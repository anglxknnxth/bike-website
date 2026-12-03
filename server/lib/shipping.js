// Shipping fee calculator. The shop ships from Marikina City.
//
// fee = rate of the biggest item class in the cart for the customer's zone
//     + extraPercent of that class rate for every additional medium/bulky unit
// Small items ride along for free when the cart already has a bigger item.
// Free shipping above a threshold covers the fee only up to maxSubsidy.
// Zones match the most specific rule first: city, then province, then island group.
import { read, transact } from './jsonDb.js';

export const CLASSES = ['small', 'medium', 'bulky'];
const RANK = { small: 0, medium: 1, bulky: 2 };

// Starting estimates from Marikina. Store owners should replace these with real courier quotes.
export const DEFAULT_SHIPPING = {
  origin: 'Marikina City, Metro Manila',
  extraPercent: 50,
  freeShipping: { threshold: 10000, maxSubsidy: 400 },
  pickup: { enabled: true, label: 'Store pickup (Marikina)', instructions: 'Pick up at our Marikina shop. We will message you when your order is ready.' },
  zones: [
    {
      id: 'marikina-nearby',
      name: 'Marikina and nearby',
      days: 'Same day or next day',
      provinces: [],
      cities: ['137402000', '137403000', '137404000', '137405000', '137401000', '045802000', '045805000', '045811000', '045813000', '045808000'],
      cityLabels: {
        137402000: 'Marikina City', 137403000: 'Pasig City', 137404000: 'Quezon City', 137405000: 'San Juan City', 137401000: 'Mandaluyong City',
        '045802000': 'Antipolo City, Rizal', '045805000': 'Cainta, Rizal', '045811000': 'San Mateo, Rizal', '045813000': 'Taytay, Rizal', '045808000': 'Rodriguez, Rizal',
      },
      rates: { small: 80, medium: 200, bulky: 350 },
    },
    { id: 'metro-manila', name: 'Metro Manila', days: '1 to 2 days', provinces: ['130000000'], cities: [], rates: { small: 120, medium: 300, bulky: 500 } },
    {
      id: 'near-provinces',
      name: 'Nearby provinces',
      days: '2 to 3 days',
      provinces: ['045800000', '031400000', '042100000', '043400000', '041000000', '035400000'],
      cities: [],
      rates: { small: 150, medium: 450, bulky: 800 },
    },
  ],
  islandGroups: {
    luzon: { name: 'Rest of Luzon', days: '3 to 5 days', rates: { small: 200, medium: 700, bulky: 1300 } },
    visayas: { name: 'Visayas', days: '5 to 8 days', rates: { small: 250, medium: 1000, bulky: 1900 } },
    mindanao: { name: 'Mindanao', days: '6 to 10 days', rates: { small: 280, medium: 1100, bulky: 2100 } },
  },
};

const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(0, Number(v)) : d);
const codes = (list) => (Array.isArray(list) ? list.map(String).filter((c) => /^\d{9}$/.test(c)).slice(0, 500) : []);
const rates = (r = {}) => Object.fromEntries(CLASSES.map((c) => [c, Math.round(num(r[c]))]));

/** Cleans an admin-submitted config. */
export function parseShipping(body = {}) {
  return {
    origin: String(body.origin || DEFAULT_SHIPPING.origin).slice(0, 120),
    extraPercent: Math.min(200, num(body.extraPercent, 50)),
    freeShipping: { threshold: num(body.freeShipping?.threshold), maxSubsidy: num(body.freeShipping?.maxSubsidy) },
    pickup: {
      enabled: Boolean(body.pickup?.enabled),
      label: String(body.pickup?.label || 'Store pickup').slice(0, 80),
      instructions: String(body.pickup?.instructions || '').slice(0, 500),
    },
    zones: (Array.isArray(body.zones) ? body.zones : []).slice(0, 50).map((z, i) => ({
      id: String(z.id || `zone-${Date.now()}-${i}`).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || `zone-${i}`,
      name: String(z.name || `Zone ${i + 1}`).slice(0, 60),
      days: String(z.days || '').slice(0, 40),
      provinces: codes(z.provinces),
      cities: codes(z.cities),
      // Display names for the admin (codes are what matching uses).
      cityLabels: Object.fromEntries(codes(z.cities).map((c) => [c, String(z.cityLabels?.[c] || c).slice(0, 80)])),
      rates: rates(z.rates),
      noFreeShipping: Boolean(z.noFreeShipping),
    })),
    islandGroups: Object.fromEntries(
      ['luzon', 'visayas', 'mindanao'].map((g) => {
        const x = body.islandGroups?.[g] || DEFAULT_SHIPPING.islandGroups[g];
        return [g, { name: String(x.name || g).slice(0, 60), days: String(x.days || '').slice(0, 40), rates: rates(x.rates) }];
      }),
    ),
  };
}

export const shippingConfig = (settings) => settings.shippingRates || DEFAULT_SHIPPING;

/** Finds the zone for an address; unknown places use the most expensive island group so the shop never undercharges. */
export function findZone(config, address = {}) {
  const city = config.zones.find((z) => address.cityCode && z.cities.includes(address.cityCode));
  if (city) return city;
  const prov = config.zones.find((z) => address.provinceCode && z.provinces.includes(address.provinceCode));
  if (prov) return prov;
  const groups = config.islandGroups;
  if (groups[address.islandGroup]) return { id: address.islandGroup, ...groups[address.islandGroup] };
  const worst = Object.entries(groups).sort((a, b) => b[1].rates.bulky - a[1].rates.bulky)[0];
  return { id: worst[0], ...worst[1], name: `${worst[1].name} (estimated)` };
}

/**
 * lines: [{ shippingClass, qty }], subtotal: merchandise total after discounts.
 * method: 'delivery' | 'pickup'. freeShippingCoupon: true when a free-shipping code is applied.
 */
export function computeShipping(config, { lines, subtotal, address, method = 'delivery', freeShippingCoupon = false }) {
  if (method === 'pickup' && config.pickup?.enabled) {
    return { method: 'pickup', fee: 0, original: 0, subsidy: 0, zone: { id: 'pickup', name: config.pickup.label, days: 'Ready for pickup' }, topClass: null };
  }
  const zone = findZone(config, address);
  const units = [];
  for (const l of lines) for (let i = 0; i < l.qty; i++) units.push(CLASSES.includes(l.shippingClass) ? l.shippingClass : 'bulky');
  units.sort((a, b) => RANK[b] - RANK[a]);
  const topClass = units[0] || 'small';
  let original = zone.rates[topClass] || 0;
  for (const cls of units.slice(1)) if (cls !== 'small') original += Math.round(((zone.rates[cls] || 0) * config.extraPercent) / 100);
  let subsidy = 0;
  const free = config.freeShipping || {};
  if (freeShippingCoupon) subsidy = original;
  else if (!zone.noFreeShipping && free.threshold > 0 && subtotal >= free.threshold) subsidy = free.maxSubsidy > 0 ? Math.min(original, free.maxSubsidy) : original;
  return { method: 'delivery', fee: original - subsidy, original, subsidy, zone: { id: zone.id, name: zone.name, days: zone.days }, topClass };
}

/** Products saved before shipping classes existed get one from their category. */
export async function ensureShippingClasses() {
  const categories = await read('categories');
  let changed = 0;
  await transact('products', (products) => {
    for (const p of products) {
      if (CLASSES.includes(p.shippingClass)) continue;
      const slug = categories.find((c) => c.id === p.categoryId)?.slug || '';
      p.shippingClass = slug === 'accessories' ? 'small' : slug === 'kids-bikes' ? 'medium' : 'bulky';
      changed++;
    }
  });
  if (changed) console.log(`[shipping] Set shipping class on ${changed} product(s)`);
}
