export const site = {
  // Full address once known, e.g. https://example.cz. While empty, canonical and social image tags are left out.
  url: import.meta.env.PUBLIC_SITE_URL || '',
  // Paste the token from Cloudflare > Web Analytics to switch visitor statistics on.
  // The privacy notice adds its statistics section automatically when this is set.
  analyticsToken: import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN || '',
  legalUpdated: { en: '26 December 2026', cs: '26. prosince 2026' },
};

export const analyticsEnabled = site.analyticsToken !== '';
