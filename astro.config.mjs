// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rmSync } from 'node:fs';

// The work-only site (PUBLIC_SITE_MODE=work) ships none of the personal site's public files.
/** @type {import('astro').AstroIntegration} */
const workOnlyCleanup = {
  name: 'work-only-cleanup',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (process.env.PUBLIC_SITE_MODE !== 'work') return;
      for (const file of ['og.png', 'media/theme.mp3', 'media/sand']) rmSync(new URL(file, dir), { force: true, recursive: true });
    },
  },
};

// Canonical origin. Set SITE_URL in Vercel once a custom domain exists.
// VERCEL_PROJECT_PRODUCTION_URL is a Vercel system variable (host only, no protocol).
const site =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://example.com');

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  // On the personal site the work pages are noindex (the work-only site is the one to find), so they stay out of the sitemap too.
  integrations: [
    workOnlyCleanup,
    sitemap({ filter: (page) => process.env.PUBLIC_SITE_MODE === 'work' || !/^\/(work|movements)\//.test(new URL(page).pathname) }),
  ],
  devToolbar: { enabled: false },
  // pages are tiny and static; prefetching cost more main-thread time than it saved
  prefetch: false,
  // the chapters used to live under /grimoire/
  redirects: { '/grimoire/[slug]': '/movements/[slug]' },
});
