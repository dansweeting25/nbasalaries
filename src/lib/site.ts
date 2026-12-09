// Site-wide constants. League figures are the 2026-27 values used across the site (see the methodology page).
export const SITE = {
  url: 'https://nbasalaries.com',
  name: 'NBA Salaries',
  tagline: 'A clearer view of the business of basketball.',
  season: '2026-27',
  seasonShort: '2026-27',
  gaId: 'G-QPK9L46XZ6',
  // Microsoft Clarity project id. Leave empty to disable; Clarity then never loads.
  clarityId: (import.meta.env.PUBLIC_CLARITY_ID as string | undefined) || '',
  // Optional Cloudflare Turnstile site key for the contact form (the Worker needs TURNSTILE_SECRET as well).
  turnstileKey: (import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined) || '',
};

export const LEAGUE = {
  cap: 164_961_000,
  tax: 200_428_000,
  apron1: 209_015_000,
  apron2: 221_686_000,
  rookieMin: 1_357_763,
  twoWay: 678_882,
};

export const NAV = [
  { href: '/', label: 'Players' },
  { href: '/teams/', label: 'Teams' },
  { href: '/articles/', label: 'Articles' },
  { href: '/about/', label: 'About' },
  { href: '/methodology/', label: 'Methodology' },
  { href: '/contact/', label: 'Contact' },
];

export const FOOTER = {
  explore: [
    { href: '/', label: 'Player salaries' },
    { href: '/teams/', label: 'Team payrolls' },
    { href: '/positions/guards/', label: 'Guard salaries' },
    { href: '/positions/forwards/', label: 'Forward salaries' },
    { href: '/positions/centers/', label: 'Center salaries' },
    { href: '/articles/', label: 'Articles' },
    { href: '/methodology/', label: 'Methodology' },
    { href: '/contact/', label: 'Contact' },
  ],
  info: [
    { href: '/about/', label: 'About' },
    { href: '/who-runs-nba-salaries/', label: 'Who runs NBA Salaries' },
    { href: '/how-we-use-ai/', label: 'How we use AI' },
    { href: '/privacy-policy/', label: 'Privacy policy' },
    { href: '/cookie-notice/', label: 'Cookie notice' },
  ],
  notes: ['Independent salary research. Not affiliated with the NBA or its teams.', 'All salary figures in USD.'],
};

export const LOGO_IMG = '/wp-content/uploads/2026/09/nba-salaries-basketball-logo-7-e1789225545313.png';

// Information pages served at /<slug>/ (src/pages/[slug].astro); articles share that URL space.
export const INFO_PAGES = ['about', 'methodology', 'who-runs-nba-salaries', 'how-we-use-ai', 'privacy-policy', 'cookie-notice', 'contact'];
