# Teha

Shiru's personal site and portfolio, built after the feeling of *Philharmonics* by Agnes Obel: gothic,
melancholy, and beautiful in the way of something that already knows how it ends.

**The idea.** The whole site is one slow drowning. You start above black water, looking down at white roses
that are bleeding and a name that sinks when it's left alone. Scrolling takes you through the surface and all the way down.

| Depth | Section | What happens |
| --- | --- | --- |
| The surface | The name | One drop of blood falls and the name comes up after it. It sinks while nobody touches it; stirring the water brings it back. Somebody is down there with it. Petals fall, float and drown, and the roses give when you push them. Scroll, and you pass through it. |
| The waterline | About | "By day" stands above the water, and at first so does its reflection. Then it turns red and says "By night". The line itself is water: touch it. |
| The deep | Hobbies | Nine drowned belongings, each in a room of its own: a dead greenhouse, a hotel corridor, a ward, a burning wood, a circus tent, a doorway full of webs, a wall of torn paper, a summer camp. Every room takes over from the last in its own way. The things are nearly black until you come close. They give when you brush past, and each still has something going on: a candle in the house, a page turning, a hand behind the glass. |
| Between them | | A house stands on the waterline, and in its reflection somebody is in. A spiral staircase takes you down to the belongings. A pair of doors swings shut behind them, and opens on the letter. |
| The riverbed | Contact | A sheet of paper, and a hand. The ink runs as you write. Send the letter and the paper floats up, and the hand reaches after it too late. |
| Looking up | Footer | The light, the roses around it a long way away, and their petals coming down to you. The way back up is a swim. |
| Still water | The work page | The same water at first light, perfectly still. Here the reflection matches. Nothing personal, and no blood. |

Astro 7 (static) and TypeScript. No framework and no animation library: one hand-written WebGL 2
shader, Web Audio and CSS (scroll-driven animation, cross-document view transitions, popover). The work page has no canvas at all.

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
  content/site.ts      all copy
  styles/global.css    colours (.night personal, .dawn work), type, the button
  lib/water.ts         the water: surface, inside, and the view back up (soft pass, then a sharp one at full resolution)
  lib/depth.ts         how deep the reader is, 0 to 1: sets --depth, and tells the sound
  lib/descent.ts       inertia for the wheel (Lenis) and GSAP ScrollTrigger; never loaded on touch or with reduced motion
  lib/rooms.ts         the rooms behind the belongings, and how each takes over from the last
  lib/waterline.ts     the line between day and night, as a string of water
  lib/sound.ts         the underwater hum, the drips, and the switch for the site's sound
  components/          Title (letters that surface), Reflection (type turned over in water), Nav, Icon
  sections/            personal: Hero, Waterline, Deep, Letter; work: WorkTop, Record, Stack, History, Letter; Footer
  assets/source/       original film-style source artwork for the current theme
  assets/water/        processed underwater specimens used on the site
  pages/               index, [...work] (/work/), movements/[slug], 404, robots.txt, site.webmanifest
scripts/
  art/drown.py         regenerates src/assets/water from src/assets/source (pure Pillow)
  art/ghosts.py        the same for the four pictures behind the scroll transitions
  make-brand.mjs       regenerates the social cards and icons from the running site
  check.mjs, shots.mjs tests and screenshots
```

To change a specimen, replace its file in `src/assets/source/` (or add an entry in `scripts/art/drown.py`)
and run `python3 scripts/art/drown.py`.

## Checks

```bash
npx astro preview --port 4322
```

```bash
npm test          # uses every interactive piece once, then axe-core (WCAG 2.2 AA) on every page
```

## Sound

Off on every visit until someone asks for it. The water is synthesised in the browser and is muffled by a low-pass filter that follows `--depth`: 7 kHz at the surface, 190 Hz on the riverbed. The track itself is not filtered; the water only listens to it, to move with it.
There is no recording of Agnes Obel's music anywhere on the site. *The Tea Party That Never Ended*
(Teha's track, made with Suno, `public/media/theme.mp3`) plays from "Dark lullabies".
Before launch, confirm that your Suno plan's current terms allow public use of the track.

## Accessibility

- Everything works by keyboard and without sound. All text is real text; the canvases are decoration.
- `prefers-reduced-motion`: the water, the titles and everything drifting in it hold still. Scrolling still takes you down.
- "Hold still", in the bar of the personal page, does the same for everything that moves by itself, for as long as the tab is open. On the work page nothing keeps moving.
- Only the wheel is smoothed. Keys, links, the scrollbar and "Swim back up" stay the browser's own.
- Without WebGL 2 or JavaScript the name is set as plain type, everything is lit, and all the words are readable.
- No cookies, analytics or trackers. `sessionStorage` holds two marks: that this tab has seen the personal page, and that it was told to hold still.

## Fonts

IM Fell Double Pica (digitally reproduced by Igino Marini, www.iginomarini.com) and Schibsted Grotesk (Bakken & Bæck, Henrik Kongsvoll), both SIL OFL, self-hosted from
`src/assets/fonts/` with their licences.

## Left over from earlier themes

`src/assets/` (apart from `source/`, `water/`, `cv/`, and the fonts above), `public/media/sfx/`, `public/fonts/` and `design/canva/`
hold artwork from earlier versions. The site doesn't use it.
