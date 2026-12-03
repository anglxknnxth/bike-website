// Resets the JSON database with sample data and generates placeholder images.
// Usage: npm run seed      (WARNING: replaces products, categories, orders and settings)
import './env.js';
import fs from 'fs/promises';
import path from 'path';
import { UPLOADS_DIR } from './lib/paths.js';
import { replace } from './lib/jsonDb.js';
import { ensureAdmin } from './lib/auth.js';
import { applyPhotos } from './photos.js';
import { addExtraCatalog } from './catalogExtra.js';
import { newId } from './lib/util.js';

// ---------------------------------------------------------------------------
// Placeholder artwork (SVG). Replace these by uploading real photos in the CMS.
// ---------------------------------------------------------------------------

function wheel(cx, cy, r, tire, color) {
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * (r - tire)).toFixed(1)}" y2="${(cy + Math.sin(a) * (r - tire)).toFixed(1)}" stroke="#9aa3ad" stroke-width="2"/>`;
  }).join('');
  return `<g>${spokes}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1d232b" stroke-width="${tire}"/><circle cx="${cx}" cy="${cy}" r="${r - tire / 2 - 3}" fill="none" stroke="${color}" stroke-width="3" opacity=".6"/><circle cx="${cx}" cy="${cy}" r="9" fill="#1d232b"/></g>`;
}

function bikeSvg({ color, bg1, bg2, type = 'mtb', label, mirror = false }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="1200" height="900">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#bg)"/>
<circle cx="640" cy="120" r="180" fill="#fff" opacity=".18"/>
<ellipse cx="400" cy="525" rx="300" ry="22" fill="#000" opacity=".12"/>
${bikeArt({ color, type, mirror })}
</svg>`;
}

function bikeArt({ color, type = 'mtb', mirror = false }) {
  const tire = { mtb: 22, road: 10, gravel: 15, ebike: 16, kids: 16 }[type] ?? 16;
  const scale = type === 'kids' ? 0.78 : 1;
  const rear = [230, 380];
  const front = [570, 380];
  const bb = [385, 395];
  const seat = [335, 222];
  const head = [535, 212];
  const headLow = [550, 262];
  const bar =
    type === 'road' || type === 'gravel'
      ? `<path d="M535 190 L585 186 Q612 186 610 212 Q606 236 584 232" fill="none" stroke="#1d232b" stroke-width="9" stroke-linecap="round"/>`
      : `<path d="M528 186 L590 176" stroke="#1d232b" stroke-width="9" stroke-linecap="round"/><rect x="575" y="168" width="26" height="16" rx="6" fill="#1d232b"/>`;
  const fork =
    type === 'mtb'
      ? `<line x1="${headLow[0]}" y1="${headLow[1]}" x2="560" y2="320" stroke="#2b3139" stroke-width="16" stroke-linecap="round"/><line x1="560" y1="320" x2="${front[0]}" y2="${front[1]}" stroke="#c9ced4" stroke-width="10" stroke-linecap="round"/>`
      : `<line x1="${headLow[0]}" y1="${headLow[1]}" x2="${front[0]}" y2="${front[1]}" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`;
  const battery = type === 'ebike' ? `<rect x="-60" y="-15" width="120" height="30" rx="12" fill="#1d232b" transform="translate(468 322) rotate(-38)"/><rect x="-50" y="-4" width="40" height="8" rx="4" fill="#7CFC9A" transform="translate(468 322) rotate(-38)"/>` : '';
  const tubes = [
    [bb, seat],
    [seat, head],
    [bb, headLow],
    [bb, rear],
    [[seat[0], seat[1] + 18], rear],
  ]
    .map(([a, b]) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${type === 'road' ? 11 : 14}" stroke-linecap="round"/>`)
    .join('');
  const tx = mirror ? 'translate(800 0) scale(-1 1)' : '';
  return `<g transform="${tx}"><g transform="translate(400 430) scale(${scale}) translate(-400 -430)">
${wheel(...rear, 130, tire, color)}${wheel(...front, 130, tire, color)}
${tubes}${fork}${battery}
<line x1="${head[0]}" y1="${head[1]}" x2="${headLow[0]}" y2="${headLow[1]}" stroke="#2b3139" stroke-width="18" stroke-linecap="round"/>
<line x1="${seat[0]}" y1="${seat[1]}" x2="326" y2="190" stroke="#2b3139" stroke-width="10" stroke-linecap="round"/>
<path d="M290 186 Q330 172 372 184 L366 194 Q330 188 296 196 Z" fill="#1d232b"/>
<line x1="${head[0]}" y1="${head[1]}" x2="535" y2="188" stroke="#2b3139" stroke-width="10" stroke-linecap="round"/>
${bar}
<circle cx="${bb[0]}" cy="${bb[1]}" r="26" fill="none" stroke="#2b3139" stroke-width="8"/>
<line x1="${bb[0]}" y1="${bb[1]}" x2="${bb[0] + 30}" y2="${bb[1] + 42}" stroke="#2b3139" stroke-width="9" stroke-linecap="round"/>
<line x1="${bb[0] + 18}" y1="${bb[1] + 46}" x2="${bb[0] + 46}" y2="${bb[1] + 46}" stroke="#1d232b" stroke-width="9" stroke-linecap="round"/>
</g></g>`;
}

const ICONS = {
  helmet: (c) => `<path d="M220 360 Q230 180 400 170 Q570 180 580 360 Z" fill="${c}"/><path d="M220 360 L580 360 L560 392 L240 392 Z" fill="#1d232b"/><path d="M300 200 Q330 260 320 340 M400 172 L400 340 M500 200 Q470 260 480 340" stroke="#fff" stroke-width="14" fill="none" opacity=".6" stroke-linecap="round"/>`,
  light: (c) => `<path d="M520 300 L760 200 L760 420 Z" fill="#fff6b0" opacity=".7"/><rect x="250" y="250" width="280" height="110" rx="40" fill="#1d232b"/><circle cx="480" cy="305" r="38" fill="${c}"/><circle cx="480" cy="305" r="20" fill="#fffbe0"/><rect x="300" y="290" width="110" height="30" rx="15" fill="#3a424d"/>`,
  lock: (c) => `<path d="M290 330 L290 210 Q290 120 400 120 Q510 120 510 210 L510 330" fill="none" stroke="#c9ced4" stroke-width="44" stroke-linecap="round"/><rect x="230" y="310" width="340" height="150" rx="34" fill="${c}"/><circle cx="400" cy="385" r="22" fill="#1d232b"/>`,
  bottle: (c) => `<rect x="335" y="120" width="130" height="50" rx="12" fill="#1d232b"/><rect x="370" y="90" width="60" height="40" rx="10" fill="#3a424d"/><path d="M320 170 L480 170 Q510 180 505 230 L505 470 Q505 500 475 500 L325 500 Q295 500 295 470 L295 230 Q290 180 320 170 Z" fill="${c}"/><rect x="295" y="280" width="210" height="70" fill="#fff" opacity=".35"/>`,
};

function iconSvg({ icon, color, bg1, bg2, label }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="1200" height="900">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#bg)"/><circle cx="640" cy="120" r="180" fill="#fff" opacity=".18"/>
<ellipse cx="400" cy="525" rx="220" ry="18" fill="#000" opacity=".12"/>
${ICONS[icon](color)}
</svg>`;
}

function sceneSvg({ title, color, sky1, sky2 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#sky)"/>
<circle cx="1220" cy="260" r="120" fill="#ffd27a" opacity=".9"/>
<path d="M0 640 L260 380 L420 520 L640 300 L900 600 L1100 420 L1320 580 L1600 360 L1600 900 L0 900 Z" fill="#000" opacity=".18"/>
<path d="M0 720 L300 560 L560 700 L820 520 L1120 720 L1400 600 L1600 680 L1600 900 L0 900 Z" fill="#000" opacity=".25"/>
<path d="M0 820 Q800 740 1600 820 L1600 900 L0 900 Z" fill="#111" opacity=".55"/>
<g transform="translate(900 300) scale(.85)">${bikeArt({ color, type: 'mtb' })}</g>
<text x="60" y="860" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#fff" opacity=".5">${title}</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const categories = [
  { name: 'Mountain Bikes', slug: 'mountain-bikes', description: 'Hardtails and full suspension rigs for trails, bundok, and rough roads.', look: { type: 'mtb', bg1: '#e8f5e9', bg2: '#b7dfbf' } },
  { name: 'Road Bikes', slug: 'road-bikes', description: 'Light, fast and efficient for long rides on smooth pavement.', look: { type: 'road', bg1: '#e3f2fd', bg2: '#b3d4f5' } },
  { name: 'Gravel Bikes', slug: 'gravel-bikes', description: 'One bike for pavement, dirt roads and weekend adventures.', look: { type: 'gravel', bg1: '#fff3e0', bg2: '#f7d3a1' } },
  { name: 'E-Bikes', slug: 'e-bikes', description: 'Pedal-assist bikes that make the daily commute easy, even uphill.', look: { type: 'ebike', bg1: '#ede7f6', bg2: '#cbbbec' } },
  { name: 'Kids Bikes', slug: 'kids-bikes', description: 'Safe, sturdy and fun first bikes for the little riders.', look: { type: 'kids', bg1: '#fffde7', bg2: '#f8ec9c' } },
  { name: 'Accessories', slug: 'accessories', description: 'Helmets, lights, locks and everything else for the ride.', look: { bg1: '#eceff1', bg2: '#cfd8dc' } },
].map((c, i) => ({ id: newId(), ...c, order: i + 1 }));

const cat = (slug) => categories.find((c) => c.slug === slug);

const bikeSpecs = (frame, fork, wheel, drive, brakes, weight, sizes) => ({ Frame: frame, Fork: fork, 'Wheel Size': wheel, Drivetrain: drive, Brakes: brakes, Weight: weight, Sizes: sizes });

const products = [
  {
    name: 'Bundok Trail 29', brand: 'Padyak', category: 'mountain-bikes', price: 28500, compareAtPrice: 32000, stock: 8, featured: true, color: '#2e7d32', colors: ['Forest Green', 'Matte Black'],
    shortDescription: 'A do-it-all 29er hardtail built for Philippine trails.',
    description: 'The Bundok Trail 29 is our best selling hardtail. Big 29 inch wheels roll over roots and rocks, the 120mm air fork keeps the front planted, and the 1x12 drivetrain gives you a gear for every climb.\n\nPerfect for first-time trail riders who want a bike they will not outgrow.',
    specs: bikeSpecs('6061 Aluminum, internal routing', '120mm air suspension, lockout', '29 inch', '1x12 speed', 'Hydraulic disc', '13.4 kg', 'S, M, L, XL'),
  },
  {
    name: 'Bundok Enduro FS', brand: 'Padyak', category: 'mountain-bikes', price: 64900, stock: 3, featured: true, color: '#e65100', colors: ['Sunset Orange'],
    shortDescription: 'Full suspension for steep, rowdy descents.',
    description: 'Long travel, modern geometry and a dropper post as standard. The Bundok Enduro FS is made for riders who climb to earn the descent.',
    specs: bikeSpecs('Aluminum, 150mm rear travel', '160mm air, 3-position', '27.5 inch', '1x12 speed', '4-piston hydraulic disc', '15.2 kg', 'M, L, XL'),
  },
  {
    name: 'Talampas XC 29er', brand: 'Talampas', category: 'mountain-bikes', price: 18900, stock: 12, color: '#1565c0', colors: ['Ocean Blue', 'White'],
    shortDescription: 'An affordable cross-country hardtail to start your trail life.',
    description: 'Simple, reliable and light enough to enjoy. The Talampas XC is a great entry point into mountain biking with a coil fork and mechanical disc brakes.',
    specs: bikeSpecs('6061 Aluminum', '100mm coil, lockout', '29 inch', '2x9 speed', 'Mechanical disc', '14.6 kg', 'S, M, L'),
  },
  {
    name: 'Habagat Aero 700c', brand: 'Habagat', category: 'road-bikes', price: 72000, compareAtPrice: 78000, stock: 4, featured: true, color: '#c62828', colors: ['Racing Red', 'Stealth Black'],
    shortDescription: 'Carbon aero road bike for speed on long flats.',
    description: 'Aero tube shapes, a full carbon frame and fork, and 2x11 shifting. The Habagat Aero is for riders chasing faster group rides and personal records.',
    specs: bikeSpecs('Full carbon, aero profile', 'Carbon, tapered', '700c', '2x11 speed', 'Hydraulic disc', '8.1 kg', '50, 52, 54, 56'),
  },
  {
    name: 'Kalsada Sport 700c', brand: 'Padyak', category: 'road-bikes', price: 24500, stock: 10, color: '#00838f', colors: ['Teal', 'Silver'],
    shortDescription: 'Comfortable endurance road bike for fitness and commuting.',
    description: 'Relaxed geometry, smooth aluminum frame and reliable 2x8 gearing. The Kalsada Sport is perfect for your first road bike.',
    specs: bikeSpecs('6061 Aluminum', 'Carbon blades', '700c', '2x8 speed', 'Rim caliper', '10.2 kg', '50, 52, 54, 56'),
  },
  {
    name: 'Lakbay Gravel GRX', brand: 'Lakbay', category: 'gravel-bikes', price: 45800, stock: 5, featured: true, color: '#6d4c41', colors: ['Earth Brown', 'Sand'],
    shortDescription: 'Fast on pavement, confident on dirt. Built for adventure.',
    description: 'Wide 45mm tires, mounts for racks and bags, and a 1x11 gravel drivetrain. Ride from the city to the mountains in one trip.',
    specs: bikeSpecs('Aluminum, rack and fender mounts', 'Carbon, thru-axle', '700c x 45mm', '1x11 speed', 'Hydraulic disc', '9.9 kg', 'S, M, L'),
  },
  {
    name: 'Lakbay Adventure', brand: 'Lakbay', category: 'gravel-bikes', price: 29900, stock: 7, color: '#558b2f', colors: ['Olive'],
    shortDescription: 'A tough, value-packed bike for touring and bikepacking.',
    description: 'Steel frame comfort, plenty of mounts and gearing low enough for loaded climbs.',
    specs: bikeSpecs('Chromoly steel', 'Steel, triple mounts', '700c x 40mm', '2x9 speed', 'Mechanical disc', '11.8 kg', 'S, M, L'),
  },
  {
    name: 'Agos E-City 250W', brand: 'Agos', category: 'e-bikes', price: 54000, stock: 6, featured: true, color: '#5e35b1', colors: ['Violet', 'Pearl White'],
    shortDescription: 'Pedal-assist city e-bike. Arrive fresh, skip the traffic.',
    description: 'A 250W hub motor and removable battery give you up to 80 km of assisted range. Fenders, rack and lights included, so it is ready for the daily commute.',
    specs: { ...bikeSpecs('Aluminum step-through', 'Suspension, 60mm', '700c', '1x8 speed', 'Hydraulic disc', '22 kg', 'One size'), Motor: '250W rear hub', Battery: '36V 13Ah, removable', Range: 'Up to 80 km' },
  },
  {
    name: 'Agos E-Trail', brand: 'Agos', category: 'e-bikes', price: 98500, stock: 2, color: '#283593', colors: ['Midnight Blue'],
    shortDescription: 'Electric mountain bike with a powerful mid-drive motor.',
    description: 'Climb anything. The Agos E-Trail pairs a mid-drive motor with full suspension for twice the trail time.',
    specs: { ...bikeSpecs('Aluminum full suspension', '150mm air', '29 / 27.5 mullet', '1x12 speed', '4-piston hydraulic disc', '24.5 kg', 'M, L'), Motor: '250W mid-drive, 85Nm', Battery: '625Wh integrated', Range: 'Up to 120 km' },
  },
  {
    name: 'Batang Padyak 16"', brand: 'Padyak', category: 'kids-bikes', price: 6800, stock: 15, color: '#f9a825', colors: ['Sunny Yellow', 'Pink', 'Sky Blue'],
    shortDescription: 'A light first pedal bike with training wheels included.',
    description: 'For kids 4 to 6 years old. Light frame, easy-reach brakes and removable training wheels.',
    specs: bikeSpecs('Aluminum', 'Rigid steel', '16 inch', 'Single speed', 'V-brake + coaster', '7.5 kg', 'For 100 to 120 cm'),
  },
  {
    name: 'Batang Padyak 20"', brand: 'Padyak', category: 'kids-bikes', price: 8900, stock: 9, color: '#d81b60', colors: ['Magenta', 'Lime'],
    shortDescription: 'A geared bike for growing riders ready for more.',
    description: 'For kids 6 to 9 years old. Six speeds help them keep up on family rides.',
    specs: bikeSpecs('Aluminum', 'Rigid steel', '20 inch', '1x6 speed', 'V-brake', '9.8 kg', 'For 115 to 135 cm'),
  },
  {
    name: 'Halo Ventilated Helmet', brand: 'Padyak', category: 'accessories', price: 2450, stock: 25, featured: true, color: '#43a047', icon: 'helmet', colors: ['Green', 'Black', 'White'],
    shortDescription: 'Light, cool and certified. 18 vents for hot Manila rides.',
    description: 'In-mold construction, adjustable fit dial and removable washable pads.',
    specs: { Certification: 'CPSC / EN1078', Vents: '18', Weight: '260 g', Sizes: 'M (54-58cm), L (58-62cm)' },
  },
  {
    name: 'Ilaw USB Light Set', brand: 'Padyak', category: 'accessories', price: 1150, stock: 40, color: '#fb8c00', icon: 'light', colors: [],
    shortDescription: 'Bright front and rear lights, rechargeable via USB-C.',
    description: '400 lumen front light and 50 lumen rear light with 5 modes each. Tool-free mount.',
    specs: { Front: '400 lumens', Rear: '50 lumens', Charging: 'USB-C', Runtime: 'Up to 10 hours', 'Water resistance': 'IPX5' },
  },
  {
    name: 'Kandado U-Lock', brand: 'Padyak', category: 'accessories', price: 1690, stock: 18, color: '#e53935', icon: 'lock', colors: [],
    shortDescription: 'Hardened steel U-lock with frame mount and 3 keys.',
    description: '16mm hardened steel shackle and anti-pick cylinder. Comes with a mounting bracket.',
    specs: { Shackle: '16mm hardened steel', Size: '245 x 160 mm', Keys: '3', Weight: '1.2 kg' },
  },
  {
    name: 'Tubig Bottle 750ml', brand: 'Padyak', category: 'accessories', price: 350, stock: 60, color: '#1e88e5', icon: 'bottle', colors: ['Blue', 'Clear', 'Black'],
    shortDescription: 'BPA-free squeeze bottle that fits every cage.',
    description: 'Soft, easy-squeeze body and a high-flow valve. Dishwasher safe.',
    specs: { Capacity: '750 ml', Material: 'BPA-free LDPE', 'Dishwasher safe': 'Yes' },
  },
];

// ---------------------------------------------------------------------------

async function writeImage(folder, name, svg) {
  await fs.mkdir(path.join(UPLOADS_DIR, folder), { recursive: true });
  await fs.writeFile(path.join(UPLOADS_DIR, folder, name), svg, 'utf8');
  return `/uploads/${folder}/${name}`;
}

const SAMPLE_PREFIX = 'sample-';

async function clearSampleImages() {
  const folders = await fs.readdir(UPLOADS_DIR, { withFileTypes: true }).catch(() => []);
  for (const f of folders) {
    if (!f.isDirectory()) continue;
    for (const file of await fs.readdir(path.join(UPLOADS_DIR, f.name))) {
      if (file.startsWith(SAMPLE_PREFIX)) await fs.unlink(path.join(UPLOADS_DIR, f.name, file));
    }
  }
}

async function main() {
  await clearSampleImages();
  const now = Date.now();
  const outProducts = [];

  for (const [i, p] of products.entries()) {
    const c = cat(p.category);
    const slug = p.name.toLowerCase().replace(/"/g, 'in').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const images = [];
    if (p.icon) {
      images.push(await writeImage(c.slug, `${SAMPLE_PREFIX}${slug}-1.svg`, iconSvg({ icon: p.icon, color: p.color, ...c.look, label: p.name })));
    } else {
      images.push(await writeImage(c.slug, `${SAMPLE_PREFIX}${slug}-1.svg`, bikeSvg({ color: p.color, ...c.look, label: p.name })));
      images.push(await writeImage(c.slug, `${SAMPLE_PREFIX}${slug}-2.svg`, bikeSvg({ color: p.color, type: c.look.type, bg1: '#f5f5f4', bg2: '#d6d3d1', label: p.name, mirror: true })));
    }
    const { category, color, icon, ...rest } = p;
    outProducts.push({
      id: newId(),
      slug,
      ...rest,
      compareAtPrice: rest.compareAtPrice || null,
      sku: `PB-${String(i + 1).padStart(4, '0')}`,
      categoryId: c.id,
      images,
      featured: Boolean(rest.featured),
      active: true,
      createdAt: new Date(now - i * 3600_000).toISOString(),
    });
  }

  const outCategories = [];
  for (const c of categories) {
    const first = outProducts.find((p) => p.categoryId === c.id);
    const { look, ...rest } = c;
    outCategories.push({ ...rest, image: first?.images[0] || '', createdAt: new Date(now).toISOString() });
  }

  const hero = await writeImage('site', `${SAMPLE_PREFIX}hero.svg`, sceneSvg({ title: 'Padyak Bike Co.', color: '#ff5a1f', sky1: '#1f2937', sky2: '#f97316' }));
  const banner1 = await writeImage('site', `${SAMPLE_PREFIX}banner-ebike.svg`, sceneSvg({ title: 'E-Bikes', color: '#7c4dff', sky1: '#312e81', sky2: '#a78bfa' }));
  const banner2 = await writeImage('site', `${SAMPLE_PREFIX}banner-trail.svg`, sceneSvg({ title: 'Trail', color: '#43a047', sky1: '#064e3b', sky2: '#34d399' }));
  const about = await writeImage('site', `${SAMPLE_PREFIX}about.svg`, sceneSvg({ title: 'Our shop', color: '#0ea5e9', sky1: '#0c4a6e', sky2: '#fbbf24' }));

  const settings = {
    storeName: 'Padyak Bike Co.',
    tagline: 'Bicycles, gear and good vibes since 2015',
    logo: '',
    currency: 'PHP',
    announcement: 'Free shipping nationwide on orders over ₱10,000',
    hero: {
      eyebrow: 'New season lineup',
      title: 'Ride further. Ride happier.',
      subtitle: 'Mountain, road, gravel and e-bikes, assembled and tuned by our mechanics before they reach your door.',
      ctaText: 'Shop bikes',
      ctaLink: '/shop',
      secondaryText: 'Browse e-bikes',
      secondaryLink: '/shop?category=e-bikes',
      image: hero,
    },
    features: [
      { title: 'Free shipping', text: 'On orders over ₱10,000 anywhere in the Philippines.' },
      { title: 'Shop assembled', text: 'Every bike is built, tuned and test ridden before shipping.' },
      { title: 'Secure payment', text: 'Pay safely online with card through Stripe.' },
      { title: '1-year warranty', text: 'Frame and parts coverage on every bike we sell.' },
    ],
    banners: [
      { title: 'Beat the traffic', text: 'Pedal-assist e-bikes with up to 80 km of range.', ctaText: 'Shop e-bikes', link: '/shop?category=e-bikes', image: banner1 },
      { title: 'Hit the trails', text: 'Hardtails and full suspension bikes for every level.', ctaText: 'Shop mountain bikes', link: '/shop?category=mountain-bikes', image: banner2 },
    ],
    about: {
      title: 'Our story',
      body: 'Padyak Bike Co. started as a small repair stall in Marikina, fixing bikes for neighbors on weekends. Today we are a full bicycle shop, but we still treat every customer like a kapitbahay.\n\nEvery bike we sell is assembled, tuned and test ridden by our own mechanics. We only stock bikes we would ride ourselves, and we stay around after the sale for tune ups, repairs and advice.\n\nWhether it is your first bike or your fifth, we are here to help you ride further and happier.',
      image: about,
    },
    contact: {
      email: 'hello@padyak.example',
      phone: '+63 917 000 0000',
      address: '123 Shoe Avenue, Marikina City, Metro Manila',
      hours: 'Mon to Sat, 9:00 AM to 7:00 PM',
      mapEmbed: '',
    },
    social: { facebook: 'https://facebook.com', instagram: 'https://instagram.com', tiktok: '' },
    footerText: 'Bicycles, parts and accessories. Proudly Filipino owned.',
    shipping: { fee: 350, freeThreshold: 10000 },
    seo: { title: 'Padyak Bike Co. | Bicycles in the Philippines', description: 'Shop mountain, road, gravel, e-bikes and kids bikes online.' },
  };

  await replace('categories', outCategories);
  await replace('products', outProducts);
  await replace('orders', []);
  await replace('settings', settings);
  await ensureAdmin();
  // Swap the generated art for the real sample photos in client/src/assets/images.
  await applyPhotos();
  // Parts, extra accessories and bikes with photos.
  await addExtraCatalog();

  console.log(`Seeded ${outCategories.length} categories, ${outProducts.length} products. Images in server/uploads/<category>/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
