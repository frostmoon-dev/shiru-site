# Teha

Shiru's personal site and portfolio, built after *Philharmonics* by Agnes Obel.

**The idea.** The word means a love of harmony, and it has *harmonics* in it: the ways a single string
divides itself when it sounds. So the site is a piano with the lid off, beside a river. Everything is a
string, and everything drawn here is drawn by something vibrating.

| Where | What happens |
| --- | --- |
| The name | Piano strings run the height of the screen and vibrate only where they pass through a letter. Move across them to pluck them. The river reflects it all, and rises as you scroll. |
| Titles | Set as standing waves: heavy where the string swings, hairline where it is still. Each chapter is the next harmonic. |
| Left hand, right hand | Day and night as the two hands of one piece. The left repeats; the right is composed as it plays, and never the same twice. |
| Nine notes in sand | Chladni figures. Each hobby has a key; its note shakes 12,000 grains into the figure for that pitch, and they settle into one of Teha's own cut-outs. |
| Sympathetic strings | Twenty-six strings beside the letter form. Each letter you type plucks its own. |
| Work: The full range | Tools by register, from copper-wound bass strings to bare treble wire. |
| Work: The long score | The career on a time axis. Every note is held for as long as it lasted; dashed means the exact dates aren't on the record. |

Astro 7 (static) and TypeScript. No framework and no animation library: hand-written WebGL 2, canvas, Web Audio and
CSS (scroll-driven animation, `linear()` springs, cross-document view transitions, popover). About 35 kB of JavaScript.

## Run it

```bash
npm install
```

```bash
npm run dev       # http://localhost:4321
```

```bash
npm run build     # type-checks (astro check), then builds to dist/
```

Node 22.23.4 or later is required (Astro 7's minimum).

## Deploy (Vercel)

Import the repo in Vercel. The Astro preset is detected and the output is static `dist/`.
`vercel.json` adds long-term caching for hashed assets and a few security headers.

### Environment variables (all optional)

| Name | What it does |
| --- | --- |
| `SITE_URL` | Canonical origin for `<link rel="canonical">`, Open Graph and `sitemap.xml`. Falls back to `https://$VERCEL_PROJECT_PRODUCTION_URL`, then `https://example.com`. |
| `PUBLIC_SITE_MODE` | Leave unset for the personal site. Set to `work` for the recruiter-only site (see below). |
| `PUBLIC_CONTACT_ENDPOINT` | A form endpoint that accepts a JSON `POST` and answers `2xx` (for example a Formspree form URL). **Not set yet:** the contact form currently opens the visitor's mail app (`mailto:`). The button label says so. |

`PUBLIC_*` variables end up in the browser. Never put secrets in them. See `.env.example`.

### Two sites from one codebase: personal and work-only

The personal site has everything: `/` is about Teha (hobbies, contact) and `/work/` is
the work page (résumé, tools, experience, a work contact). The work page
never links back to the personal one for a visitor who opened it directly, and on the personal domain
it's marked `noindex`. If you have viewed the personal page in the same browser tab, the work page
adds "Back to Teha" to the menu. That link is created by script from a
per-tab mark, so it is never in the HTML, and the work-only site leaves it out entirely.

To give recruiters **only** the work page, deploy the same repo a second time as a work-only site.
It builds the work page at `/` and leaves out everything personal: no hobbies,
socials, music, "Teha", personal email, or the personal social card.

1. In Vercel: **Add New… → Project**, import this same repository again, and give the project a
   neutral name (the name becomes its `*.vercel.app` address), e.g. `nurfatihah-muhammad`.
2. Under **Settings → Environment Variables**, add `PUBLIC_SITE_MODE` = `work` (all environments).
3. Optionally add `SITE_URL` with that project's address or a custom domain, then deploy.

Share that address with recruiters. Share the personal one with everyone else.

## Edit the words

All copy is in **`src/content/site.ts`**.

## Structure

```
src/
  content/site.ts      all copy         content/glyphs.json   outlines of the two names
  styles/global.css    colours, type, the string button
  lib/strings.ts       the string field and the river (fragment shader)
  lib/sand.ts          the singing plate
  lib/piano.ts         the synthesised piano, the hall, and the switch for the site's sound
  components/          Title (standing wave), StringLine (a rule that can be plucked), StringField, Nav, Icon
  sections/            personal: Hero, Hands, Figures, Letter; work: WorkHeader, Record, Stack, History, Letter; Footer
  pages/               index, [...work] (/work/), movements/[slug], 404, robots.txt, site.webmanifest
scripts/
  art/make_art.py      regenerates the sand drawings and the name outlines
  make-brand.mjs       regenerates the social cards and icons from the running site
  check.mjs, shots.mjs tests and screenshots
```

To change a hobby's drawing, point its entry in `scripts/art/make_art.py` at another cut-out in `src/assets/collage/`
and run `python3 scripts/art/make_art.py <name>`.

## Checks

```bash
npx astro preview --port 4322
```

```bash
npm test          # uses every interactive piece once, then axe-core (WCAG 2.2 AA) on every page
```

## Sound

Off on every visit until someone asks for it. The piano is synthesised in the browser, so there is nothing to download and
no recording of Agnes Obel's music anywhere on the site; what it plays is its own. *The Tea Party That Never Ended*
(Teha's track, made with Suno, `public/media/theme.mp3`) plays from the "Dark lullabies" note.
Before launch, confirm that your Suno plan's current terms allow public use of the track.

## Accessibility

- Everything works by keyboard and without sound. All text is real text; the canvases are decoration.
- `prefers-reduced-motion`: the strings, the river and the titles hold still, and the sand goes straight to its drawing.
- Without WebGL 2 or JavaScript the name is drawn plainly and all the words are readable.
- No cookies, analytics or trackers. `sessionStorage` holds one mark: that this tab has seen the personal page.

## Fonts

Imbue (Tyler Finck) and Schibsted Grotesk (Bakken & Bæck, Henrik Kongsvoll), both SIL OFL, self-hosted from
`src/assets/fonts/` with their licences.

## Left over from earlier themes

`src/assets/` (apart from `collage/`, `cv/` and the fonts above), `public/media/sfx/`, `public/fonts/` and `design/canva/`
hold artwork from earlier versions. The site doesn't use it.
