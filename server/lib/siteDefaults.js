// Default homepage content. Used by the seed/photos scripts and to fill in
// settings keys that older data files do not have yet.

export function defaultHome(img = {}) {
  return {
    announcements: [
      'Free shipping nationwide on orders over ₱10,000',
      'Every bike is assembled and tuned by our mechanics',
      'Free first tune-up within 30 days of purchase',
    ],
    slides: [
      {
        image: img.slideAlpine || '',
        eyebrow: 'New season lineup',
        title: 'Built for the climb',
        subtitle: 'Trail-ready mountain bikes, tuned by our mechanics before they reach your door.',
        ctaText: 'Shop mountain bikes',
        ctaLink: '/shop?category=mountain-bikes',
      },
      {
        image: img.slideRoad || '',
        eyebrow: 'Road and gravel',
        title: 'Go further, faster',
        subtitle: 'Light road bikes and do-it-all gravel machines for long weekend rides.',
        ctaText: 'Shop road bikes',
        ctaLink: '/shop?category=road-bikes',
      },
      {
        image: img.slideSunset || '',
        eyebrow: 'Ride every day',
        title: 'Your next ride starts here',
        subtitle: 'Bikes, gear and service from riders who love it as much as you do.',
        ctaText: 'Shop all',
        ctaLink: '/shop',
      },
    ],
    rows: [
      { title: 'Featured bikes', subtitle: 'Hand-picked by our mechanics', source: 'featured', ctaText: 'Explore range' },
      { title: 'On sale now', subtitle: 'Great bikes at better prices', source: 'sale', ctaText: 'Shop the sale' },
      { title: 'Ride essentials', subtitle: 'Helmets, lights, locks and more', source: 'accessories', ctaText: 'Explore range' },
    ],
    services: {
      eyebrow: 'Padyak Service Center',
      title: 'Expert service, every ride',
      text: 'From quick tune-ups to full overhauls and bike fitting, our mechanics keep you rolling. Every bike bought from us gets a free first tune-up.',
      ctaText: 'Book a service',
      ctaLink: '/contact',
      image: img.services || '',
    },
    newsletter: {
      title: 'Join the Padyak crew',
      text: 'New arrivals, group ride invites and members-only deals. No spam, promise.',
    },
  };
}

// Couriers shown in the admin. trackingUrl may contain {tracking}, which is replaced
// by the order's tracking number. Without it, the link opens the courier's tracking page.
export const DEFAULT_COURIERS = [
  { name: 'LBC', trackingUrl: 'https://www.lbcexpress.com' },
  { name: 'J&T Express', trackingUrl: 'https://www.jtexpress.ph' },
  { name: 'Ninja Van', trackingUrl: 'https://www.ninjavan.co/en-ph' },
  { name: 'Flash Express', trackingUrl: 'https://www.flashexpress.ph' },
  { name: 'Lalamove', trackingUrl: '' },
  { name: 'Grab Express', trackingUrl: '' },
  { name: 'Own delivery', trackingUrl: '', inHouse: 'yes' },
  { name: 'Store pickup', trackingUrl: '' },
];

/** Fills keys missing from saved settings without overwriting anything. */
import { DEFAULT_SHIPPING } from './shipping.js';

export function withDefaults(settings = {}) {
  const d = defaultHome();
  const home = settings.home || {};
  return {
    ...settings,
    // Older saved lists get the in-house courier added so own delivery is always available.
    shippingRates: settings.shippingRates || DEFAULT_SHIPPING,
    couriers: settings.couriers?.length
      ? settings.couriers.some((c) => c.inHouse)
        ? settings.couriers
        : settings.couriers.map((c) => (c.name === 'Own delivery' ? { ...c, inHouse: 'yes' } : c))
      : DEFAULT_COURIERS,
    announcements: settings.announcements?.length ? settings.announcements : settings.announcement ? [settings.announcement] : d.announcements,
    home: {
      slides: home.slides?.length ? home.slides : settings.hero ? [{ ...settings.hero }] : [],
      rows: home.rows || d.rows,
      services: home.services || d.services,
      newsletter: home.newsletter || d.newsletter,
    },
  };
}

