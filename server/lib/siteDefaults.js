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

/** Fills keys missing from saved settings without overwriting anything. */
export function withDefaults(settings = {}) {
  const d = defaultHome();
  const home = settings.home || {};
  return {
    ...settings,
    announcements: settings.announcements?.length ? settings.announcements : settings.announcement ? [settings.announcement] : d.announcements,
    home: {
      slides: home.slides?.length ? home.slides : settings.hero ? [{ ...settings.hero }] : [],
      rows: home.rows || d.rows,
      services: home.services || d.services,
      newsletter: home.newsletter || d.newsletter,
    },
  };
}

