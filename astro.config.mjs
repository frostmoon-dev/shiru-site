// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { rmSync } from 'node:fs';

// The work-only site (PUBLIC_SITE_MODE=work) ships none of the personal site's public files.
/** @type {import('astro').AstroIntegration} */
const workOnlyCleanup = {
  name: 'work-only-cleanup',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (process.env.PUBLIC_SITE_MODE !== 'work') return;
      for (const file of ['og.png']) rmSync(new URL(file, dir), { force: true });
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
  // On the personal site, /work/ is noindex (the work-only site is the one to find), so it stays out of the sitemap too.
  integrations: [react(), workOnlyCleanup, sitemap({ filter: (page) => new URL(page).pathname.replace(/\/$/, '') !== '/work' })],
  devToolbar: { enabled: false },
  // pages are tiny and static; prefetching cost more main-thread time than it saved
  prefetch: false,
  fonts: [
    {
      // Body text & museum index labels: Jost (Owen Earl / Indestructible Type, SIL OFL 1.1).
      // Futura-proportioned geometric clarity that mirrors Japanese gallery monographs and pairs
      // effortlessly with high-contrast Cormorant Garamond headings.
      provider: fontProviders.google(),
      name: 'Jost',
      cssVariable: '--font-body',
      weights: [400, 500, 600],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Helvetica Neue', 'Arial', 'sans-serif'],
    },
    {
      // The handwriting in the margins (personal page only): La Belle Aurore by Kimberly Geswein,
      // SIL OFL 1.1. Only downloaded when a note is actually on the page.
      provider: fontProviders.google(),
      name: 'La Belle Aurore',
      cssVariable: '--font-hand',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['cursive'],
    },
    {
      // Display face: Cormorant Garamond — delicate hairline serif echoing Italian operatic
      // Coloratura libretti and Japanese fine-art exhibition monographs.
      provider: fontProviders.google(),
      name: 'Cormorant Garamond',
      cssVariable: '--font-display',
      weights: [300, 400, 500],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Georgia', 'serif'],
    },
  ],
  vite: {
    // three.js is one ~740 kB chunk. It is only fetched on desktop, after idle, when a WebGL
    // effect (hero ink/petals, grimoire) actually mounts, so the default 500 kB warning is noise.
    build: { assetsInlineLimit: 2048, chunkSizeWarningLimit: 800 },
  },
});
