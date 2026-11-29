# FIZ™ — The Evolution of an Everyday Ritual

Immersive launch website for FIZ™ Apple Cider Vinegar Effervescent Tablets.
React 19 · Vite 8 · TypeScript · Three.js · React Three Fiber · Drei · GSAP + ScrollTrigger · Lenis.

**Art direction:** a cinematic studio. Chapters 01, 03 and 06–08 are black-and-white; chapters 02,
04 and 05 keep the dark identity but bring natural colour through the subjects themselves -
golden apple cider vinegar, ripe fruit, green-tinted water - rendered as offline CGI (see *CGI
pipeline* below). Original monochrome tokens: Tokens: `#000000` pure black, `#101010` studio
black, `#292929` charcoal, `#606060` ambient grey, `#F5F5F5` soft white, `#FFFFFF` pure white
(`src/styles/global.css`, `:root`). Body text uses `#A3A3A3` for contrast. The packaging keeps its
original colours; flavour colours appear only as active-product light, the pedestal glow, the
floor pool and small indicators.

**References, as actually analysed:**
- **SPYLT** (hero motion, round 5) - the supplied recording
  (`Videos/Screen Recordings/Screen Recording 2026-11-28 021938.mp4`, 7.7 s, 30 fps, read with
  FFmpeg) plus the live site in headless Chrome. Observed: a tiny, heavily blurred can fades in at
  the centre (0–0.35 s) and sharpens; the second headline line opens inside a −3° rectangle whose
  `clip-path` widens from the centre (0.45–0.95 s); the cans burst outward from behind it while
  line 1 rises letter by letter (1.05–1.45 s) and settle by ~2.5 s: two sharp cans leaning in
  either side of the centred copy, the rest blurred along the edges. The live DOM shows the cans
  are a **pre-rendered video** (`hero-bg.mp4`) under DOM text (Antonio 700, letter-split line 1,
  `h1` in a rotated, clip-path-revealed box). FIZ re-creates the choreography in **real-time 3D**
  with the accurate tube model (genuine rotation, any aspect ratio, crisp labels at rest) and
  follows the brief's stage order (products lead, copy follows). Stage-by-stage comparison:
  `production/qa/40-hero-stages-vs-spylt.jpg`. **Round 5b:** on request the hero's *animation*
  was reverted to the previous one. **Round 7:** on request the hero's original *composition* is
  back too (the Green Apple tube at the centre, six flavours around it, recovered from the project
  history); the round-5 copy, type, centred layout and CTA stay. Sheet 40 documents a
  choreography and composition that are no longer used.
- **CIAO Energy** was analysed from the supplied screen recording
  (`Videos/Screen Recordings/Screen Recording 2026-11-27 154316.mp4`, 19.7 s, read with OpenCV).
  It covers ingredient inspection (0–8 s), the curved product sweep (9.5–14 s) and the flavour-stage
  formation (15–17 s). It contains **no flavour switch**, so the switch choreography follows the
  written brief, not observed footage.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build -> dist/
npm run preview
npm run assets     # regenerate all derived assets from ../FIZ (Python 3 + OpenCV)
npm run cgi:encode # re-encode production/renders -> public/assets/cgi (Python 3 + Pillow)
python -I production/scripts/build_tablet_surface.py   # Benefits: the films' tablet surface as tileable textures
python production/blender/render_queue.py "C:/path/to/blender.exe"   # re-render all CGI (Blender 4.5 LTS)
```

## Experience map (copy is verbatim from the approved PDF)

| # | Section | Visual system |
|---|---|---|
| 01 | The Beginning (round 5 copy, original composition + animation) | Full-viewport black studio; no loading screen. **Copy (round 5, unchanged):** one centred column - eyebrow, the condensed italic headline (line 2 in a −2.5° white box), support line, tagline, lime CTA ("Discover the Evolution", now leading to chapter 02). The light copy lines carry a soft local text shadow (round 7), because the restored centred product now sits behind them. **Composition and animation (round 7: the hero's original, recovered from the project history - the state before the round-5 redesign):** the Green Apple tube at the centre (2k label), framed at real depths by Strawberry, Blueberry, Orange, Pineapple, Grape and Lemon Ginger (1k labels), all in focus, fog 12–30; portrait phones: Green Apple with Strawberry and Orange. The studio key light opens and the floor haze comes up; the Green Apple tube rises from below the frame while turning a full rotation (2.5 s, expo.out, from 0.05 s) and settles its tilt (1.6 s from 1.35 s, power3.out, no overshoot); the six flavours burst out from behind it, spinning, into their places (1.8 s, expo.out, from 0.55 s, 0.07 s apart); the headline lines rise from their masks at 1.25 s, the rest of the copy fades up from 1.6 s; from 2.3 s a single slow idle float, damped pointer parallax and camera orbit, rising bubbles; scroll drifts the products apart and dollies the camera, the copy lifts away. The round-5 depth-of-field layers were removed with the round-5 composition. The entrance waits for textures + compiled programs (2.5 s safety cap); phones play the copy at once. |
| ~~02~~ | ~~Where It All Began (Origin)~~ | **Removed in round 7 on request**, with its navigation link, WebGL plate compositor, styles, transitions, preloads, shipped plates and Origin-only tooling. The supplied photographs and the approved storyboard stay in `production/source/origin/` (source material, not shipped). |
| 02 | A Generation of Change — *The Art of Transformation* | Black studio, 600vh. A 150-frame Cycles film: suspended golden apple cider vinegar (a free-floating liquid disc in its natural oscillation modes, orbiting droplets, trapped micro-bubbles, back-lit) gathers into a disc and crystallises into the speckled effervescent tablet along a noise-driven front, which then turns under a light sweep. An artistic transition, not a manufacturing depiction. Then the real-time Green Apple tube rises through a light sweep, decelerating out of a 1¼ turn, and settles in a studio (contact shadow, light pool). Typography: the headline split on the diagonal (top-left / bottom-right), heavy italic statement lines, the question as an italic statement above the tablet, a four-scene timeline along the bottom. The film is drawn at 78 % of cover so the subject has black negative space; frame edges are feathered. Renumbered from 03 in round 7 (chapter mark *02 / Chapter One — The Evolution*); its CTA now leads to chapter 03. |
| 03 | The FIZ Difference (Benefits, new in round 7) | Black studio, 640vh, one continuous scroll-scrubbed real-time shot (`BenefitsStage.tsx`) built only from approved elements: the accurate FIZ tube (same geometry and labels as every stage), the effervescent tablet of the Cycles films (same profile; its surface recipe ported to textures by `build_tablet_surface.py`) and the site's bubble shader. The chapter answers the three drawbacks the Evolution names (*measuring, mixing and getting past its intense sourness*) one at a time; each drawback is a giant outlined word behind the subject, struck through with a hairline at the hero's −2.5° angle as its answer lands. **Intro:** *Some things are worth keeping. Others are worth reinventing.* + the approved introduction (both from the PDF's page 01, no longer shown in the hero), the Green Apple tube in a pool of light. **01 No measuring — A Little Tablet.** The cap lifts away, one tablet rises out of the tube, turns to the lens and comes forward into a macro close-up while the tube leaves the shot. **02 No mixing — Thousands of Tiny Bubbles.** The tablet effervesces (a dense micro-bubble stream off its face, larger bubbles carrying on upward, fine fizz round the edge) and slowly shrinks as it dissolves. **03 Fruit flavour — Ten Fruit Flavours.** The tube returns; a scan line travels up its label ten times and passes it through every flavour in spectrum order back to Green Apple, the rim light taking each flavour's accent, a mono ticker naming each (approved flavour titles). The tube turns only ±0.3 rad, so the back panel (unverified mock-up claims) is never shown. **Outro:** *The familiar, made extraordinary.* + "Find Your FIZ" (lime primary CTA, to the flavour stage). A rail (01–03) shows and jumps to each benefit. Every sentence is approved PDF copy (sources in `BENEFITS`, `src/data/content.ts`); no health, nutritional, dosage or efficacy claim. Portrait: the subject in the upper half, the tube leaves and returns sideways (never behind the copy). Reduced motion: the shot follows the scroll, no text movement, no bubble motion. |
| 04 | The Story Within — *Inside Every FIZ* | Full-color photographs pair fresh apple with a vinegar detail, let visitors browse ten flavour inspirations, and show a tablet and sparkling water. The scene links, progress line, and photo reveals follow the scroll. Reduced motion presents all three scenes as stills. |
| 05 | The Moment of Transformation — *Inside the Fizz* | One continuous 150-frame slow-motion macro film (Cycles): **The Awakening** — the tablet descends toward a dark water surface (mirror reflection, horizon streaks); **The Spark** — rings spread, the camera dives through the surface, ~12 000 simulated bubbles stream from the tablet (air at relative IOR 1/1.333: silvery total-internal-reflection rims; rise speed grows with radius); **The Reveal** — green-apple colour diffuses through the water as a noise-driven volume while the tablet dissolves. Typography as film subtitles: centred italic statement lines one at a time, the impact line above the tablet, the three approved steps as large-numeral captions, the outro over a darkened final frame. "Experience the Magic" replays the film as a glide that any wheel/touch input interrupts. |
| 06 | A World of Flavour | Fullscreen 3D stage after the CIAO recording and the supplied FIZ composition. **Formation (scroll-pinned):** one central product, then the camera pulls back while the other nine flavours spawn in from outside the frame at staggered depths, and the brushed-metal ceiling fixture and pedestal (lathe-modelled, anisotropic metal, emissive rings) move in to frame it. **Carousel:** all ten tubes ride one continuous elliptical path driven by a single tweened position, so a switch moves, turns, re-lights and re-colours everything in one ~1.0–1.4 s timeline. The pedestal colour is blended between neighbouring flavours mid-move. Controls: drag/swipe with fling, arrows, slider (click or drag), roving-radio keyboard, direct selection from the collection. **Inspection:** Explore Ingredients brings the product forward, clears the formation, retracts the fixtures and turns the tube to each label area for the three approved categories, with vertical tabs and a flavour-coloured scan ring. |
| 07 | The FIZ Collection | The supplied studio photographs, consistently framed, with tilt and glare hover. A card opens the flavour in 3D. No prices or ratings. |
| 08 | Frequently Asked Questions | Sticky heading and the existing question accordion, followed by the site footer. |

## Architecture

```
src/
  data/            flavours.ts (verified mapping + accents), content.ts (PDF copy), logo.ts
  hooks/           motion.ts (single ticker: Lenis + ScrollTrigger + canvases), transitions.ts
                   (chapter-to-chapter cover transitions), useEnvironment.ts
  lib/             preload.ts (P2/P3 idle preloading), labels.ts (label preload without 3D code)
  components/
    animation/     Reveal (01, 06-08 headlines), Chapter (02-05: Words/Lines masks, ChapterMark,
                   Beat + beatIn/beatOut/readAlong scrubbed-timeline helpers)
    cgi/           cgi.ts (manifest, URLs, progressive load order), FrameSequence (scroll-scrubbed
                   canvas player for the Cycles sequences)
    three/         SceneCanvas (light shell: lazy mount, poster, fallback) + SceneCanvasGL (lazy chunk:
                   R3F canvas, ticker driver, warm-up), scenes.ts (lazy scene registry), tubeGeometry,
                   FizTube (ImageBitmap textures), Studio, Effervescence, HeroScene, FlavourStage +
                   StageFixtures + stageController, EvolutionStage (02), BenefitsStage + benefitsTiming
                   (03), FormulaStage (retired v1 04, unused), LineupScene (08)
    sections/      Hero, Evolution, Benefits, Ingredients, Moment, FlavourWorld, Collection, FAQ
    layout/        Nav (+ mobile menu, chapter indicator)   ui/ Button (primary CTA / ghost), Wordmark
  styles/          global.css (tokens, 01 + 06-08), chapters.css (02-05 shared stage + beats),
                   luxury.css (surfaces), sections-v2.css (03, 04, 08, transitions), type.css (type system),
                   hero.css (01 layout), buttons.css (--cta-* tokens, the only button styles)
production/
  blender/         fizlib.py + one script per CGI scene, render_queue.py (progressive renders)
  scripts/         Python asset pipeline (OpenCV, Pillow) incl. encode_sequences.py
  renders/         Cycles masters (PNG, ~490 MB; not part of the build, re-renderable)
public/assets/cgi/ encoded sequences (d = 1440 px, m = 720 px), orchard layers, sprite sheets,
                   manifest.json
```

### Typography (whole site, round 4)
Centralised in `src/styles/type.css` (loaded last). Reference: CIAO Energy's computed styles -
headlines in *Franklin Gothic ATF* 900 italic, uppercase, tight leading; body *Geist*; small UI
*Geist Mono*. ATF Franklin Gothic is a commercial face that was not licensed for this project, so
the display face is **Libre Franklin** (SIL OFL; an interpretation of Franklin Gothic with a true
900 italic). **Geist** and **Geist Mono** are SIL OFL. All three are self-hosted (latin subsets in
`public/fonts/`, licences alongside), the display italic and body faces are preloaded in
`index.html`, `font-display: swap`, and ScrollTrigger re-measures after `document.fonts.ready`.
Roles: **display** 900 italic uppercase, line-height 0.88 (chapter titles, product and ingredient
names); **statement** 700 italic sentence case (quotes, leads); **body** Geist 400; **UI** Geist
500/600; **labels** Geist Mono uppercase. Fluid sizes via `clamp()` tokens (`--fs-mega`,
`--fs-display`, ...). No serif anywhere; the FIZ wordmark is untouched (SVG).
**Hero headline (round 5):** the brief asks for a bold *condensed* display face; Libre Franklin has
no condensed width, so the hero headline uses **Archivo** (SIL OFL, Omnibus-Type; a grotesque in
the same American-gothic lineage as Franklin Gothic) at 900 italic, width axis 64 (extra
condensed), self-hosted (`archivo-latin-wdth-italic.woff2`, preloaded), token `--font-condensed`,
size `--fs-hero: clamp(30px, min(4.4vw, 8vh), 92px)` (phones: `clamp(28px, 8.4vw, 46px)`, each line
on one line). Every other heading keeps Libre Franklin.

### Product motion (stability rules)
Every product shot follows the same rules: no rotational oscillation, no layered sine wobble, no
camera sway, no overshooting eases. Motion is scroll-driven or critically damped
(`to + (from - to)·e^(-k·dt)`, `dt` clamped so a dropped frame never becomes a jump); an idle
float, where kept, is a single slow, shallow drift (hero, flavour stage, Evolution). In the hero
each product's entrance is one progress value written by one GSAP timeline, and the transforms
are written once per frame by HeroScene only (entrance lerp + idle float + pointer + scroll). Pointer
parallax is mostly positional and heavily damped. Lenis is registered first on the shared ticker,
so canvases always render with the current frame's scroll position. Label textures use the
GPU's maximum anisotropic filtering, so the printing stays crisp while the tube turns.

### Primary CTA — one style site-wide (round 5)
`src/styles/buttons.css` holds the tokens and the only button styles; `src/components/ui/Button.tsx`
is the one component. Primary CTA: background `--cta-bg #B6F536` (the Green Apple accent printed on
the pack), text `--cta-fg #080808`, hover `--cta-bg-hover #D0FF70` + 2 px lift, focus ring 2 px
`--cta-ring` with 3 px offset, pill radius, 52 px min height, Geist 600 12.5 px uppercase, one
transition timing (`--cta-dur`, `--cta-ease`). Every section's call to action is primary: Discover
the Evolution, Meet the New Generation, Discover What's Inside, Experience the Magic, Find Your
Favourite, Shop Now, Begin Your FIZ Journey. Secondary actions (Explore the Collection) use the
monochrome ghost variant; navigation controls (nav links, Find Your FIZ in the nav, menu, carousel,
tabs, Explore Ingredients) stay monochrome.

### Smooth scrolling — one coordinated animation system
The existing Lenis + GSAP setup was consolidated, not duplicated (`src/hooks/motion.ts`):
- GSAP's ticker is the only requestAnimationFrame loop. It advances Lenis, Lenis' scroll event
  updates ScrollTrigger, every R3F canvas is advanced from it (`frameloop="never"` + `advance`,
  only while visible), and the CGI players draw from it.
- Lenis: `lerp 0.1`, `smoothWheel`, `syncTouch: false` (phones keep native momentum scrolling),
  `autoRaf: false`, `lagSmoothing(0)`. No snapping, no scroll locking. Pinned chapters use CSS
  `position: sticky` inside tall sections (no pin-spacers).
- `ScrollTrigger.config({ ignoreMobileResize: true })`; refresh after `document.fonts.ready`,
  `load` and the first decoded frame of each sequence.
- Every in-page `#anchor` link and the nav go through the same smooth scroll; `#chapter` deep
  links land on load. Absolute positions use `rect.top + window.scrollY`.
- `prefers-reduced-motion`: Lenis is not created (native scrolling); scroll-mapped visuals still
  follow the user's scroll position, without movement in the text reveals.

### Chapter-to-chapter transitions (round 4, `src/hooks/transitions.ts`)
Over the last viewport of each chapter the next chapter covers the previous one. The outgoing
stage is held still - sticky stages switch to `position: fixed` (inline) exactly where they already
sit, which stays perfectly still under native touch scrolling too; the hero (not sticky) is held by
a transform - and treated, while the next chapter, painted above it, rises with its own entrance:
| Pair | Transition |
|---|---|
| Hero → Evolution | overlapping reveal: the hero dims and recedes; Evolution opens from an inset rounded card |
| Evolution → Benefits | depth: Evolution tilts back and recedes under a shadowed edge |
| Benefits → Ingredients | diagonal curtain; Benefits pushes on into the dark |
| Ingredients → Moment | mask: the Moment rises through a widening circular aperture |
| Moment → Flavours | pull-back: the Moment shrinks into a rounded card as Flavours arrives |
| Flavours → Collection | stacked: the collection slides over as the next card (rounded top, soft shadow) |
Everything is scrubbed (reverses with the scroll, holds when it stops), layout is untouched (nav
anchors and deep links land at 0 px), and the windows are compositor-friendly: transforms and
opacity only (shadows are gradient layers with animated opacity; corner radii are constant during
a hold, never animated). Under reduced motion there are no transitions.

### CGI pipeline (executed on this machine)
Blender **4.5.17 LTS** (portable build, downloaded for this work) rendered every CGI asset with
**Cycles on the GPU (OptiX, NVIDIA GTX 1650)**, OpenImageDenoise, AgX view transform. All geometry,
materials and lighting are built procedurally in `production/blender/` — no third-party models,
textures, HDRIs or stock footage:
| Scene | Script | Output |
|---|---|---|
| (removed in round 4) Orchard, apple | (scripts deleted with the Origin chapter, round 7) | no longer shipped |
| Liquid → tablet | `evolution_transform.py` | 150 frames, 1440×810, 64 spp |
| Tablet / water / bubbles / colour | `moment_dive.py` | 150 frames, 1440×810, 64 spp |
| Ingredient macro plates (04) | `ingredient_plates.py` (+ `moment_dive.py --res 960x1248`) | ACV + effervescent portrait stills shipped (the CGI fruit plate was replaced by the packaging's fruit artwork, `build_fruit_crops.py`) |
| Ingredient turntables (v1 04, not shipped) | `ingredient_sprites.py` | 7 × 24 angles, 384 px, alpha |

Renders are progressive (`render_queue.py`: even frames of every sequence first, then odd frames)
and resumable. `production/scripts/encode_sequences.py` (Pillow / libwebp) encodes WebP sequences
(desktop 1440 px q80, mobile 720 px q74), the orchard plates (with a matched warm grade), 6 × 4
sprite sheets (256 px cells) and `manifest.json`. Total 22.6 MB across both sets; a device loads
only its own set, chapter by chapter. Compositing (iris mask, feathered edges, warm grade,
dissolves, vignettes) happens in code (canvas, CSS, Pillow) — After Effects / Photoshop were not used.

### Performance (round 4)
- **Code splitting:** all WebGL (three.js, react-three-fiber, drei, every scene) is a lazy chunk
  requested at start-up in parallel with first paint; the first-paint bundle is 434 kB (143 kB gzip)
  instead of 1.43 MB (414 kB). Sections render their DOM, posters and fallbacks immediately.
- **Preloading** (`src/lib/preload.ts`, no loading screen): P1 immediate (fonts, hero labels);
  P2 when the hero is usable and the browser idle (every flavour label + cap print, the next films'
  coarse frames, the Benefits tablet surface and 1k labels, the Ingredients visuals); P3 next idle window (Moment frames, collection photos,
  then finer frames). Low fetch priority, a few requests at a time, skipped
  on Save-Data / 2G; everything lands in the caches the sections use.
- **Textures** load as ImageBitmaps (decoded and flipped off the main thread) and are shared per URL
  across tubes and canvases; drei's synchronous upload-on-mount is not used. **Warm-up** before a
  canvas draws: one texture upload per frame, `compileAsync` over every object (hidden ones too),
  then one off-screen frame in idle time (environment capture). Shader error read-back is off in
  production builds (it blocked the main thread on every compile).
- Canvases measure layout size (`offsetSize`), so the transitions' scaling never resizes a drawing
  buffer. Only canvases near the viewport exist; they draw only while visible.
- The CGI players load frames progressively (every 16th frame first, then 8th, 4th, 2nd, all) and
  draw only when the displayed frame changes; adjacent frames are cross-faded.
- DPR capped at 1.75 (desktop) / 1.5 (mobile).

### Accessibility
- All copy is semantic HTML (one `h1`, an `h2` per chapter, `h3` per item). Every canvas has a
  text label describing the film or scene.
- `prefers-reduced-motion` disables Lenis, entrance spins, idle float and parallax. Scroll scenes still map to scroll position, which the user controls.
- There is a skip link. The flavour picker is a radiogroup with arrow-key navigation; the
  ingredient index (04) is a vertical tablist with arrow / Home / End keys, `aria-selected` and an
  accessible name on every icon button. Lighthouse accessibility: 100 (desktop and mobile).
- Without WebGL, each 3D stage shows the matching product photograph.

## Verification — round 7: original hero restored, Origin removed, Benefits added (2026-11-28)
Production build (`vite preview`), headless Chrome (ANGLE D3D11, GTX 1650), 1440×900 and 390×844.
- **Hero = the original, from the project history.** No git history exists; the earlier versions
  were recovered from the Claude Code session transcripts and file-history snapshots. The very
  first hero (2026-11-27 morning) had the Green Apple tube right of centre with four flavours; the
  composition described in the brief - one main product at the centre with the others around it -
  was introduced the same day (round 2) and kept until the round-5 redesign; round 3 then removed
  its settle overshoot (back.out) and rotational wobble at the user's request (product shake). The
  restored `HeroScene.tsx` is that last pre-round-5 version: the diff against it is only the
  warm-up and start gating (no visual effect); layout, timings, eases, per-frame transforms and
  camera are identical. Entrance stages captured on the production build at 0.25-3.2 s.
- **Hero copy unchanged:** every copy element's resting geometry (eyebrow, both headline lines,
  support, tagline, CTA) differs from before by **0.00 px** at 1440×900 and 390×844. Added: a soft
  local text shadow on the light copy lines (the centred product now sits behind them).
- **Entrance pacing**, A/B against the pre-change build in the same session (alternating runs):
  median 6.9–7.0 ms vs 6.9 ms, p95 7.1 ms vs 7.1–7.2 ms, 1 frame > 50 ms in each; the scene is
  ready ~200 ms sooner (no depth-of-field passes). One run pair was degraded for both builds alike
  by background load on the machine.
- **Scroll** (real wheel events, Evolution's last viewports → Benefits → Ingredients, both ways):
  median 7.0 ms (143 Hz) both directions; down p95 14–21 ms with 2–7 frames > 50 ms, up p95
  7.5–13.8 ms. The longest frame (137–214 ms, no script attribution) is the first frame of the
  Benefits → Ingredients window, when the stage is pinned and the diagonal curtain starts; the same
  transition into Evolution in the pre-change build measured 208 ms (+153/118 ms) at its start.
  The Benefits canvas mounts on approach (~100 ms, like Evolution's) and uploads every texture it
  will use before its first frame (one per frame); its labels are 1k (the tube is never wider than
  ~170 px there).
- **Navigation:** nav links Evolution · Benefits · Ingredients · The Moment · Flavours · Collection;
  menu 01–08; skip link to Evolution; hero CTA → Evolution, Evolution CTA → Benefits, Benefits CTA →
  flavour stage, nav → Benefits and the `#benefits` deep link all land at 0 px; the rail lands on
  each benefit with `aria-current`. No `#origin` element remains.
- No console errors or warnings, no failed requests (normal and reduced motion). Reduced motion:
  the hero shows its final composition at once; Benefits follows the scroll without text movement.
- `npm run build` passes (`tsc --noEmit` clean); first-paint bundle 432.8 kB (142.5 kB gzip), the
  Benefits stage a 10 kB lazy chunk.

## Verification — round 5b: hero animation reverted (2026-11-28)
Production build, headless Chrome 158 (this time at the display's 143 Hz).
- **Layout unchanged:** the hero copy's resting geometry (position and size of eyebrow, both
  headline lines, support, tagline, CTA) differs from round 5 by **0 px** at 1440×900 and 390×844.
  The headline lines became masks for the restored line rise; their padding is cancelled by
  negative margins.
- **Pacing** (rAF, entrance window, 4 runs warm + cold): median 6.9 ms, p95 7.2 ms, 0–1 frames
  > 50 ms (a ~49 ms frame at ~0.1 s as the tubes enter from below the frame edge). Two stalls of
  the restored animation were fixed without changing how it looks: the studio light's three
  gradient layers and the copy's fade-ins are now faded with opacity from load (pre-rasterised)
  instead of being shown via `visibility` mid-entrance (before: 200–460 ms stalls at 0.25 s and
  0.6 s, a 56 ms frame at the CTA's reveal).
- Reduced motion (final composition at once), phone 390×844 (copy first, products when ready): no
  console errors or warnings.

## Verification — round 5: hero redesign + CTA colour (2026-11-28)
Headless Chrome 158 (ANGLE D3D11, GTX 1650), production build (`vite preview`). QA sheets:
`production/qa/40-44`.
- **Entrance pacing** (rAF intervals over the entrance, 60 Hz in this environment), six runs, warm
  and cold cache: median 16.7 ms, **p95 17.0 ms**, 0–2 frames > 50 ms (one 50–83 ms frame at
  ~2.7 s, when the motion is already in its sub-pixel tail; the main thread is idle in it, per the
  Long Animation Frame API). Phone 390×844: p95 17.0 ms. Found and fixed on the way (before: p95
  33–50 ms, 6–8 long frames): P2 preloading decoding during the entrance (now after it),
  depth-of-field targets allocated mid-entrance (now pre-allocated and pre-drawn in the warm-up),
  GSAP promoting/demoting a compositor layer per letter (`force3D: false`), the CTA's animated
  `filter` and first raster mid-motion (opacity/transform only, rasterised at load), the nav's
  first paint mid-motion (now with the studio lights).
- **Sync:** copy and products share one clock; their first frames are within one frame (14–28 ms,
  the probe's polling interval). Cold start: scene ready 2.7–3.5 s after navigation (textures +
  program compile). Throttled to 4 Mbit/s: the copy starts on its 3 s cap and the products play
  their full entrance when ready (`44-hero-slow-network-fallback.jpg`).
- **Depth of field, measured** (Laplacian variance of each product's region, settled frame, copy
  hidden): Green Apple 13 365, Strawberry 14 699; all eight supporting products 0.1–0.7 % of that.
- **Stillness:** 0 changed pixels between captures 1.5 s apart after the entrance.
- **Layout:** every hero text element centred to 0.0 px (1440, 1920, 390, 360, 768, 844 wide); the
  headline box clears both tubes; no horizontal overflow at load (a pre-existing 36 px overflow from
  the Next Generation stage's transition scale is now clipped with `overflow-x: clip`); CTA above
  the fold on 844×390.
- **CTAs:** all seven primary CTAs compute `rgb(182,245,54)` / `rgb(8,8,8)`, 999 px radius, 54 px
  tall, same font; hover `rgb(208,255,112)`; focus `2px solid rgb(182,245,54)`; each captured
  visible in its section (`42-primary-cta-all-sections.jpg`).
- Reduced motion (final composition at once, no entrance), no WebGL (two product stills), resize
  desktop ↔ portrait, scroll exit and return (`43-hero-scroll-exit.jpg`): no console errors or
  warnings anywhere.

## Verification — round 4 (2026-11-28)
Headless Chrome (ANGLE D3D11, GTX 1650), production build (`vite preview`), 1440×900 and 390×844.
- **Flavour stage readiness** (jump straight to "Find Your FIZ" after a hero pause, cache disabled):
  product visible after **4.4 s / 3.7 s → 0.87 s / 0.84 s** (2 s / 10 s pause); 2k labels ready
  before arrival **1/10 → 10/10**. After code splitting: 0.81 s.
- **Scroll smoothness** (real wheel events through each chapter and its outgoing transition, both
  directions): median frame 7.0 ms (143 Hz display) everywhere, p95 14–49 ms. Worst single frames
  went from 1.08 s / 1.16 s (into Flavours / Collection) to 0.37 s / 0.26 s after fixing three
  causes found by tracing: drei uploading 20 textures synchronously on mount (1.5 s), the canvases
  resizing their drawing buffers every frame while a transition scaled them, and shader error
  read-back blocking on compile.
- **Stability** (scroll held, product region every 0.4 s, phase correlation): Ingredients shots and
  Origin 0.01 px; Evolution 0.28 px, Flavours 0.54 px mean (their slow designed float); hero ~1.6 px
  per 0.4 s - its smooth designed float, no reversals.
- **Transitions:** every held stage stays at its position for the whole window and is released
  after it; all nav anchors and the `#moment` deep link land at 0 px with no stage left clipped or
  held; reduced motion has no transitions and no console errors.
- **Lighthouse 12:** desktop - Performance 56, Accessibility 100, Best Practices 100, SEO 100, FCP
  0.5 s, TBT 410 ms, CLS 0, LCP 6.8 s; mobile (simulated slow 4G + 4× CPU) - Performance 42,
  Accessibility 100, Best Practices 100, SEO 100, FCP 1.7 s, TBT 3.4 s, CLS 0, LCP 12.4 s. LCP is the
  hero copy, which by design enters after the 3D products (desktop); on phones the copy no longer
  waits for the 3D (emulated phone, unthrottled: LCP 4.1 s → 2.2 s). The remaining mobile cost is
  the hero's continuous WebGL rendering on a throttled CPU.
- No console errors or warnings (normal and reduced motion, dev and production).

## Verification — round 3 (2026-11-27: stability, Origin realism, Ingredients + Next Generation redesign, type)
- **Product shake — root cause found and fixed.** Since the single-ticker change, every canvas was
  advanced with `performance.now()` in milliseconds, but R3F's `frameloop="never"` uses that value
  as `clock.elapsedTime` in seconds. All time-based motion ran ~1000× too fast (the hero float
  became a per-frame vibration, background bubbles jumped) and every `dt`-based damping snapped.
  `SceneCanvas` now passes seconds. On top of that, all oscillating wobble was removed (see
  *Product motion*).
- **Measured** (headless Chrome, scroll held still, product region captured every 0.4 s, phase
  correlation): hero — a smooth, monotonic float of ~8 px peak-to-peak over ~9 s, no frame-to-frame
  jitter (before the fix: ±4–7 px reversals between captures); flavour stage, Evolution tube and
  Ingredients tube — no measurable motion (≤ 0.6 px correlation noise, 0.00 mean pixel change).
- Interactions re-verified with the redesigned Ingredients (tabs land in their windows,
  `aria-selected` and keyboard focus follow), all nav anchors land at 0 px, `#moment` deep link,
  no console errors.

## Verification (round 2 build)
Checked in headless Chrome 158 (ANGLE D3D11) on this machine. QA sheets are in `production/qa/`
(10–20 are the 2026-11-27 redesign; 02–03 show the superseded chapters 02–05).
- `npm run build` passes (`tsc --noEmit` clean). JS 412 kB gzipped; fonts self-hosted.
- No console errors or warnings from the app in dev or production builds (normal and reduced
  motion). (Three.js logs a `THREE.Clock` deprecation from React Three Fiber internals.)
- Real mouse-wheel scrolling (Lenis) through chapters 02–05, forward and backward, 1440×900, DPR 1:
  median frame 7.0 ms in every chapter and direction (the display's 143 Hz), p95 13.8–34.7 ms. The
  longest single frame is 312 ms, once, when the chapter-04 canvas is created (environment
  pre-filtering). Full numbers: `production/qa/20-interaction-performance-report.txt`.
- Interactions: ingredient tabs (each lands in its scroll window, `aria-selected` follows), arrow
  keys move selection and focus, nav anchors land exactly on each chapter (0 px), `#moment` deep
  link, regression of the hero entrance, flavour formation and switch, collection and footer.
- Viewports: 1440×900 and 390×844 (mobile emulation).

Not tested: Safari/WebKit, Firefox, real iOS/Android hardware, touch-momentum feel on devices,
low-end GPUs, screen readers. Performance figures come from one machine (GTX 1650 / Ryzen 5).

## Honest status
See `production/ASSET_INVENTORY.md` §5. In short:
- **Hero (round 7):** the original composition puts the Green Apple tube behind the centred round-5
  copy; a soft text shadow keeps the copy legible. The tube's full entrance rotation briefly shows
  its back panel (as in the original), which carries unverified mock-up claims (see below). The
  approved long-form hero copy (*Some things are worth keeping…*, *Introducing FIZ…*, *The
  familiar, made extraordinary.*) now opens and closes the Benefits chapter.
- **Benefits (round 7):** the PDF has no benefits page, so the chapter is built only from approved
  PDF lines (sources noted in `BENEFITS`) plus short labels derived from the PDF's own sentence
  (*No measuring*, *No mixing*, *Fruit flavour*). The real-time tablet matches the films' tablet
  by recipe (profile, colours, flecks, relief); it is not a Cycles render, and the effervescence is
  the site's bubble shader (point sprites), not a fluid simulation. Known: during the Benefits →
  Ingredients transition the held Benefits stage (position: fixed, scaled 1.07) can widen the
  document for that scroll window; `overflow-x: clip` on the body hides it.
- **Origin was removed** (round 7). Its supplied photographs and approved storyboard remain in
  `production/source/origin/`; `production/ASSET_INVENTORY.md` §6 is kept as a record.
- **The CIAO display face** (ATF Franklin Gothic) is commercial; Libre Franklin (OFL) is used.
- **Label textures** are reconstructions from the concept sheets; since round 4 they keep the
  printed back panel of the sheets (product accuracy), which carries unverified mockup claims -
  see `production/ASSET_INVENTORY.md` §5.
- **Chapters 03–05 use offline CGI** rendered here in Blender Cycles (above). The models (tablet,
  liquid, water, the apple half in 04) are procedural, not scans. The procedural apple film, orchard
  and fruit plate were withdrawn in round 4; the fruit visuals now come from the packaging artwork.
- **FFmpeg** (imageio-ffmpeg build) was used by the Origin footage tool, removed with the Origin
  chapter in round 7. **After Effects / Photoshop** were not used.
- **Back-panel mockup claims** on the 3D model need regulatory confirmation before launch.
- **The two referenced reference images** were not received.
- **Collection photographs** (chapter 07) are the supplied studio shots on an olive backdrop.
  The packaging must keep its colours, so the backdrop cannot be filtered to monochrome. Matching
  the black-and-white theme needs either a re-shoot on black or the Blender renders below.
- **Fixtures and tubes** are real-time models built in three.js (the approved hero/flavour look).
  `production/blender/fiz_tube_production.py` (tube stills / GLB) was not run in this round.
