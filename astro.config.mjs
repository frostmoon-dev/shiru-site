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
      // Display face: Federo (Olexa Volochay, SIL OFL) — digital revival of Jakob Erbar's 1909
      // Art Nouveau Feder-Grotesk, echoing Charles Rennie Mackintosh's elongated architectural lettering.
      provider: fontProviders.google(),
      name: 'Federo',
      cssVariable: '--font-display',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      // Reading body & italic leads: Newsreader (Production Type, SIL OFL) — calm literary
      // cinema serif built for long-form screen reading.
      provider: fontProviders.google(),
      name: 'Newsreader',
      cssVariable: '--font-body',
      weights: [400, 500, 600],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      // Dossier metadata, season numerals & archival stamps: IBM Plex Mono (SIL OFL).
      provider: fontProviders.google(),
      name: 'IBM Plex Mono',
      cssVariable: '--font-mono',
      weights: [400, 500],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-monospace', 'monospace'],
    },
    {
      // Pencil marginalia in the edges (personal page only): La Belle Aurore (SIL OFL).
      provider: fontProviders.google(),
      name: 'La Belle Aurore',
      cssVariable: '--font-hand',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['cursive'],
    },
  ],
  vite: {
    // three.js is one ~740 kB chunk. It is only fetched on desktop, after idle, when a WebGL
    // effect (hero ink/petals, grimoire) actually mounts, so the default 500 kB warning is noise.
    build: { assetsInlineLimit: 2048, chunkSizeWarningLimit: 800 },
  },
});
