# DESIGN.md: Teha

> The shared source for how this site looks, moves and speaks. Read all of it before any UI or copy work.
> Take values from here by name. If something is missing, add it here and in the code in the same change.
>
> This describes the site as it was approved and live on 2026-12-25. Where the code disagrees with itself,
> it is listed under [Known inconsistencies](#known-inconsistencies), not quietly corrected.

Updated: 2026-12-25

## Direction

- **Concept:** one slow drowning. You start above black water, looking down at a name among white roses that are bleeding, and scrolling takes you through the surface and all the way to the riverbed.
- **Source:** the *feeling* of "Philharmonics" by Agnes Obel. Gothic, melancholy, tragic, and beautiful in the way of something that already knows how it ends. American Horror Story and Fate/Grand Order's Lostbelt 6 are references for mood.
- **Qualities:** mournful, sharp, alive.
- **Avoid:** literal (no pianos, strings or sheet music because a song is the source), cosy, corporate, still.
- **Signature:** the name that sinks when it is left alone and comes back when the water is stirred. The reflection that is honest at first and then is not.
- **Identity motif:** water, always between you and the thing. Then type lying on a waterline, and one red.
- **Themes:** the personal page is dark because it is under water. The work page is light because it is the same water at first light. Each page has one fixed theme, for that reason, and there is no toggle.

### Dials

| Page | ENERGY | RHYTHM | MOTION | Why |
| --- | --- | --- | --- | --- |
| Personal (`.night`) | 3 | 3 | 3 | Every section is its own scene, and scrolling is the story. |
| Work (`.dawn`) | 1 | 2 | 2 | A recruiter needs facts quickly. Titles surface and history lines draw themselves; little else moves. |

**Design Read, personal:** a personal portfolio for people curious about Teha, in a gothic underwater language, dial ENERGY 3 / RHYTHM 3 / MOTION 3.

**Design Read, work:** a résumé page for recruiters, in a quiet dawn version of the same water, dial ENERGY 1 / RHYTHM 2 / MOTION 2.

## The two worlds

| | Personal page | Work page |
| --- | --- | --- |
| Class on `body` | `.night` | `.dawn` |
| Reading face | Fell | Schibsted |
| Background | One WebGL canvas behind everything | Flat colour and gradients, no canvas |
| Reflection | Turns into something else | Matches |
| Red | Blood, on purpose | Interface only: hover, focus, errors, progress, and jobs still open |
| Personal content | Everything | None: no hobbies, no roses, no personal name or email |

`PUBLIC_SITE_MODE=work` builds the work page alone. Nothing from the personal side may appear in it, images included.

The page for a single job (`/movements/…`) follows the work page. The "not found" page follows the personal one, without the water.

### The way down (personal page)

| Order | Scene | Leading element |
| --- | --- | --- |
| 1 | The surface | The name, bleeding roses, a veiled woman far below |
| 2 | The waterline | "By day" above, its reflection below, a house with somebody in it |
| 3 | The stairwell | A spiral staircase turning as you descend |
| 4 | The deep | Nine belongings, each in a room of its own |
| 5 | The doors | Chapel doors shut behind you, then open |
| 6 | The riverbed | A sheet of paper and a hand |
| 7 | Looking up | The light, the roses a long way off, the way back |

**Depth.** `--depth` on `<html>` runs from 0 at the surface to 1 at the riverbed (`src/lib/depth.ts`). Light, sound and the picture without WebGL all take it from there, so nothing keeps its own idea of how deep it is:

| | At 0 | At 1 |
| --- | --- | --- |
| Light | cold moonlight, blue in it | teal-black, nothing else left |
| Net of light on the water | sharp just under the surface | gone |
| Sound | open to 7 kHz, water lapping | 190 Hz, only pressure |

Silt sinks and air rises, whichever way the reader is going. On the way back up (`water:rise`) the air streams and the light opens sooner than it closed.

No two neighbouring scenes may share a background or a way of arriving. This is what stops the page feeling static.

### The rooms

Drawn by the water's own shader (`src/lib/rooms.ts`), so they waver with it.

| Belonging | Room | How it takes over |
| --- | --- | --- |
| Cats | dead greenhouse | out of the dark, from the middle |
| Iced coffee | hotel corridor | a brass fan opens |
| Worlds I play in | old ward | tile by tile |
| Characters & AUs | burning wood | burns through |
| Cosplay | circus tent | stripes from the pole |
| Between two tongues | webs | thread by thread |
| Things I build for fun | torn wallpaper | strips roll down |
| Dark lullabies | summer camp | a bad tape |
| The aesthetic | the river | floods back in |

A new room needs a transition that belongs to that room. A plain crossfade is for reduced motion only.

## Code tokens

| What | Where |
| --- | --- |
| Type, colour, spacing, button, motion curve | `src/styles/global.css` |
| Water, light, roses, petals, the woman | `src/lib/water.ts` |
| Rooms and their transitions | `src/lib/rooms.ts` |
| How deep you are (`--depth`) | `src/lib/depth.ts` |
| Inertia, and what is tied to scroll speed (Lenis, GSAP) | `src/lib/descent.ts` |
| Every word | `src/content/site.ts` |
| Processed art, and its originals | `src/assets/water/`, `src/assets/source/` with `SOURCES.md` |
| Scripts that make the art | `scripts/art/` |

Units are CSS `rem`, with `clamp()` for anything that grows with the screen.

## Fonts

| Role | Family | Token | Weights | Why |
| --- | --- | --- | --- | --- |
| Everything on the personal page; titles, names, leads and buttons everywhere | IM Fell Double Pica (`Fell`) | `--fell` | 400, 400 italic | Seventeenth-century type cut by hand. It looks a little water-damaged. |
| Reading on the work page | Schibsted Grotesk (`Schibsted`) | `--body` in `.dawn` | 400 to 900 | Plain and legible for facts. |

- Both are self-hosted `woff2` with `font-display: swap`. No third family.
- Titles, names, labels and buttons are Fell *italic*. This is the site's voice and a deliberate choice, not a default serif headline.
- Fell has no bold. Use size, italics or space for emphasis. Schibsted uses 600.
- Numbers in a row use `font-variant-numeric: tabular-nums`.

## Type scale

Titles stay quiet and the dark around them does the work. Only names are big.

| Role | Token | Size | On screen (390 / 1280 / 1920) | Line height | Use |
| --- | --- | --- | --- | --- | --- |
| name | `--t-name` | `clamp(4rem, 13.5vw, 12rem)` | 64 / 173 / 192 px | 0.8 | "By day", "By night". Tracking -0.03em |
| title | `--t-title` | `clamp(2.5rem, 1.95rem + 2.3vw, 4.25rem)` | 40 / 61 / 68 px | 1.04 | Chapter titles. Tracking -0.012em |
| sub | `--t-sub` | `clamp(1.625rem, 1.5rem + 0.55vw, 2rem)` | 26 / 31 / 32 px | 1.05 | Belongings, sub-headings, the hero line |
| lead | `--t-lead` | `clamp(1.25rem, 1.17rem + 0.35vw, 1.5rem)` | 20 / 23 / 24 px | 1.38 | Opening paragraph, buttons, form status |
| body, personal | `--t-body` | `clamp(1.125rem, 1.09rem + 0.15vw, 1.1875rem)` | 18 / 19 / 19 px | 1.55 | Reading |
| body, work | `--t-body` | `1.0625rem` | 17 px | 1.55 | Reading |
| small | `--t-small` | `1rem`, work `0.9375rem` | 16 px, work 15 px | 1.55 | Dates, notes, footer |

The hero name is the one exception: `min(30svh, 29vw)`, because it has to fit the water. The first name on the work page is `min(18.5vw, 12rem)`.

Do not make type larger to make a section stronger. Give the section a better scene.

## Colour

Restrained: black water, bone, one red.

| Role | Token | Night | Dawn | Use |
| --- | --- | --- | --- | --- |
| ground | `--bg` | `#060c0e` | `#d5ddda` | The page, the bar once you scroll |
| text | `--fg` | `#e8e6db` | `#10201f` | Reading, titles |
| quiet text | `--soft` | `#a9b7b2` | `#3f5350` | Dates, notes, footer |
| line | `--line` | `rgb(232 230 219 / 0.24)` | `rgb(16 32 31 / 0.3)` | Hairlines. Decoration only: too faint to mark a control |
| blood | `--blood` | `#e4707b` | `#8a1122` | The one accent: hover, focus, current, errors, progress |
| selection | literal | `#fff` on `#8a1122` | same | Selected text |

The night blood is lighter than real blood so it can be read. The blood in the water itself is much darker and never carries text.

**Local sets.** Two places redefine the tokens because their ground is different:

| Where | `--fg` | `--soft` | `--blood` |
| --- | --- | --- | --- |
| Above the waterline (`.day`) | `#0b1514` | not redefined | `#8a1122` |
| The sheet of paper (`.sheet`) | `#14211f` | `#384a46` | `#84101f` |

**Depth on the work page.** The tools are listed in five layers of water, darkest first: `#0a1517`, `#17292a`, `#2f4746`, `#93a8a3`, `#b5c4bf`. Text is `#e8ece6` on the first two, `#f0f4ef` on the third and `#0c1a19` on the last two.

### Measured contrast

| Pair | Ratio | Needs |
| --- | --- | --- |
| Night: text / ground | 15.7 | 4.5 |
| Night: quiet text / ground | 9.5 | 4.5 |
| Night: blood / ground | 6.5 | 4.5 |
| Dawn: text / ground | 12.2 | 4.5 |
| Dawn: quiet text / ground | 5.9 | 4.5 |
| Dawn: blood / ground | 6.9 | 4.5 |
| Paper: text, quiet text, blood on the sheet | 10.1, 5.7, 6.2 | 4.5 |
| Work layers: text on each, darkest first | 15.5, 12.7, 9.0, 7.1, 9.9 | 4.5 |
| Dawn: field underline `#4a5a56` / ground | 5.3 | 3 |
| Words over the rooms, lowest found at 390 and 1280 px | 5.1 | 4.5 |
| The four facts, with the staircase behind them | 5.8 | 4.5 |

Text over a picture is measured on a screenshot, with the text hidden, at phone and desktop size. If it falls short, darken the picture or the shade behind the words. Do not add a box.

Colour never carries meaning alone: errors have an icon and a sentence, the current chapter has an underline, the sound button changes its words.

## Spacing and layout

| Token | Value | Use |
| --- | --- | --- |
| `--gutter` | `clamp(1.25rem, 5vw, 5rem)` | Page edge |
| `--chapter` | `clamp(6rem, 13vw, 12rem)` | Above and below a chapter |
| `--bar` | `4.25rem` | Height of the top bar |
| `--page` | `88rem` | Widest content |

There is no numbered spacing scale. Gaps in use:

- Label to field `0.35rem`. Title to words in a belonging `0.75rem`. Between fields `1.5rem`.
- Head of a section `clamp(1.5rem, 3vw, 2.5rem)`. Between columns `clamp(2rem, 6vw, 6rem)`.
- Between buttons in a row `0.25rem 2.5rem`.

Other rules:

- Reading width: `32em` for leads, `62ch` for prose, `27em` beside a belonging.
- Each belonging is at least `96svh` tall, so the next room starts on the way out of the last.
- Belongings alternate sides and are pushed off the grid on purpose (`6vw`, `9vw`). On a phone they stack: picture, then words.
- No sideways scrolling at any width. Art that hangs off the edge is clipped by its section.
- Breakpoints in use: 640, 720 (menu), 800 (belongings), 860 (work page columns), 1000, 1100 px. Reuse one of these before adding another.

## Shape and depth

- Corners are square. The only curves belong to real things: a blot of ink, a petal, a bubble, a cassette reel, the round mirror, and the `0.25rem` ends of the history lines.
- No cards, no pills, no glass. The phone menu is the only panel: flat ground colour with a `1px` line around it.
- Depth comes from darkness, blur and scale, as it does under water. No drop shadows on interface elements. The one belonging you are close to has a thin ivory edge and a soft red glow, never two at once. Hero and bar text have a soft dark shadow, only so they can be read over the roses.
- Lines are `1px`, `1.5px` for fields and dashed history lines, and `2px` for anything red.

## Icons

- One hand-drawn line set in `src/components/Icon.astro`: 32 unit grid, stroke 2, round ends, `currentColor`.
- Sizes: 18 for errors, 22 in buttons, 26 in contact links.
- Always beside words, never alone, always hidden from screen readers.

## Components

### Button (`.btn`)

Words lying on a waterline. There is one kind, for links and buttons alike.

- Fell italic at `--t-lead`, at least `3rem` (48px) tall, no box and no fill.
- A `1px` line under it at 55% opacity.
- Hover, focus and switched on (`aria-pressed`): the line fills with blood from the middle, `0.7s` on `--settle`.
- Pressed: it goes under by `3px`, and the words and the whole line turn to blood at once (`0.08s`). It comes back up in `0.35s`.
- Disabled: 70% opacity, `not-allowed` cursor.

### Top bar

- `4.25rem` tall, everything in it at least `2.75rem` (44px) each way. Short words get `0.25rem` of invisible room on both sides. It moves out of the way when you scroll down and comes back when you turn around or focus it.
- The current chapter has a `1px` underline. A `2px` red line along the bottom edge fills with your progress.
- Under 720px the links move into a menu with `3rem` (48px) rows.
- Pressed: the word drops `2px` and turns to blood.
- **Hold still** is last in the list, on the personal page only. It becomes "Let it move" while it is on. It is not shown to people who ask for less motion, because everything is still already.

### Fields and the letter

- Label above in Fell italic, with a pointer cursor because clicking it goes to the field. White at 28% behind, a line underneath, no box. At least `3.1rem` tall, and text never under 16px.
- Focus: the same red line fills across, plus the outline.
- Errors: warning icon and a sentence under the field, in the site's voice, saying what to fix.
- Status has three states: sending, sent, and failed. The failure message gives an email address to use instead.
- Sending: the paper floats up and the hand reaches after it.

### Contact links

Icon, name in Fell italic, detail in `--soft`. Rows at least `4rem` tall.

### Focus and touch

- Focus is always a `2px` blood outline, `4px` away. Never remove it.
- Touch targets are at least 44px. A link inside a sentence is the only exception. A link that is a whole line by itself is not one: give it padding, not bigger type.
- Everything that can be clicked has a pointer cursor and answers at once when pressed, never by colour alone: rows and words drop `2px`, links in a sentence get a `3px` line.

## Motion

Motion is water: slow, heavy, never bouncy, and slowing to a stop.

| Role | Value |
| --- | --- |
| Settle (`--settle`): lines filling, things coming to rest | `cubic-bezier(0.16, 0.8, 0.2, 1)`, `0.7s` to `0.9s` |
| Small interface moves: bar, underline, open and close | `cubic-bezier(0.2, 0.7, 0.1, 1)`, `0.35s` to `0.5s` |
| Colour change | `0.2s` |
| Page to page | crossfade, `0.8s` |
| Between the personal page and the work page | under black water: down `0.55s`, up `0.75s`, `1.15s` in all |
| Wheel inertia (Lenis) | `lerp 0.09`, mouse and trackpad only |
| "By day" and its reflection | slide `3.5%` of the screen in opposite directions, lean up to `8deg` with speed, upright again in `0.9s` |
| Tilt of the belonging you are near | up to `9deg` towards the pointer, `0.9s` |
| Drifting, breathing, swaying | `ease-in-out`, alternating, `4.6s` to `14s` |
| Scenes and rooms | tied to scrolling, so the reader sets the speed |

- Titles: letters come up out of the water one after another (`Title.astro`). On the personal page they are seen through it first, spread and bent, and end exactly at rest. Paragraphs on the personal page rise once (`data-rise`).
- Every belonging has one small thing still going on: a cat breathing, a page turning, a candle, a hand behind the glass.
- Things respond: water ripples, roses give and bleed more when you come near, belongings move when you brush past. Contact links send out a ring. The tape moves the water around it while it plays.
- The pointer stays the visitor's own. In the water behind it there is a little light and a thin ring, which opens and turns red over anything that can be pressed.
- "By day" is drafted: six hairlines rule the house before it is there. Under the water the same lines are broken. They measure the house, so they never spread into a background grid.
- Flicker belongs to light on a thing, never to words: two dips in half a second, every 13 seconds, on the belonging you are near.
- **Touch screens** get the real water, `--depth` and every scroll scene, but not Lenis, GSAP, the ring, the tilt or the glow. The libraries are never downloaded there, nor with reduced motion.
- **Without WebGL** (`.no-water`): still roses, the red and a light that fades with `--depth`, all in CSS.
- Never fade everything up in the same way. Never add movement with no source in the scene.
- **Reduced motion:** everything holds still, rooms crossfade as you scroll, and the film of the woman is not loaded.
- **Hold still** (`src/lib/hold.ts`): stops everything that moves by itself, and stays on for the tab. Scrolling still moves things. Anything new that runs by itself must stop for it: endless CSS animations do so on their own, code has to ask `holding()`.
- The work page has no such button because nothing there keeps moving. Its reflection comes to rest in under five seconds.
- **No flashing.** The bad tape changes at most five times a second. That is the limit.
- **CSS note:** write scroll animations as `--along: view(); animation-timeline: var(--along);`. Written directly, the build folds them into something browsers ignore. Do not write `animation: linear both` without a name, which the build turns into `none`.

## Pictures and weight

- The picture is sharp: the water is drawn at the screen's own resolution, up to 2.5x, and steps down only if the device struggles.
- Colour is drained and cold. Rooms may be warm, but always dim, and darker where words sit.
- Everything looks photographed and old. No cartoons, no 3D blobs, no stock illustration.
- No recognisable faces, no actors, and no artwork copied from a show or game.
- Moving pictures with transparency travel as one video: colour on the left, outline on the right. The shader puts them together.
- Rooms load one ahead and are released behind you. The heaviest room today is 93 KB; keep new ones at or under that.
- Reading the whole personal page loads about 2.2 MB. Treat that as the ceiling, and scrolling must stay smooth.
- Record every new picture in `src/assets/source/SOURCES.md`.

## Sound

Off until asked for, on every visit. Pressure, a low hum and an occasional drip, made in the browser. One low-pass filter follows `--depth`, so it is open air at the top and only pressure on the riverbed, and it opens again as you swim up. The track is never filtered. The only recording is Teha’s own piece, "The Tea Party That Never Ended". None of Agnes Obel’s music is used. The button always says which state it is in: play, finding the tape, or stop. If the track can’t be loaded, a sentence under the button says so, and pressing again tries again.

## Voice and copy

- First person, dry, a little sad, a little funny. "Cats, always. The best colleagues: quiet, warm, and they never ask for a status update."
- Chapter titles are part of the story: "What the water kept", "Leave it with the river".
- Buttons say what happens: "Listen underwater", "See my work", "Download the résumé".
- Errors stay in voice and stay useful: "That address won’t reach you. Check it?"
- The work page is plain: role, dates, tools, results. No water jokes about the career itself.
- No em dashes. Use a comma, a colon, a full stop or parentheses. Ranges use an en dash: "2022 – present".
- Curly apostrophes. British spelling. Dates as "Feb 2026".
- No invented numbers, quotes, clients or awards. Facts about work come from the résumé and LinkedIn.
- No "Get started", "Learn more", "seamless", "passionate" or similar.

## Not on this site

- Cards in a grid, icon tiles above headings, badges, pills, glass panels, gradient text, purple to blue.
- A second accent colour. Gold and orange belong inside the rooms, not in the interface.
- Small capital labels above headings, numbered sections, decorative arrows.
- A replaced cursor, a marquee, a full-page grid, film scratches, or anything that flickers while it is being read.
- A generic crossfade or fade-up where a scene could have its own way in.
- Anything from `ui-ux-pro-max` or another tool that conflicts with this file. This file wins.

### Kept on purpose

General design checklists will flag these. They are choices:

| Choice | Reason |
| --- | --- |
| Italic serif for titles and buttons | It is the voice of the site, chosen for its age and its damage |
| Dark page with no light toggle | The page is under water; the light version is the work page |
| Different motion in every scene | Asked for: each section should feel like a different season |
| Horror imagery | It is the mood of the source |

## Known inconsistencies

Found in the code while writing this, and still there.

| What | Where | Suggested fix |
| --- | --- | --- |
| Three near-identical curves: `--settle`, `(0.2, 0.7, 0.1, 1)` and `(0.2, 0.7, 0.2, 1)` | Bar, history, résumé, hero | Give the small-move curve a token and drop the third |
| Text sizes with no token: `0.8125`, `1.0625`, `1.1`, `1.1875`, `1.25`, `1.375` and `1.5rem` | Bar, field labels and text, tools, history | Add one or two roles between body and lead, then reuse them |
| The years under the history lines are 13px, below the small size | Work page | Use `--t-small` if they fit |
| The ground, `#060c0e`, and the dark red, `#8a1122`, are typed out in several places | Global styles, bar, hero, waterline | Refer to tokens |
| Six breakpoints, some close together (800 and 860) | Several sections | Merge when those sections are next touched |
| `hand-surface.webp` is no longer used | `src/assets/water/` | Remove it, along with the step that makes it |
