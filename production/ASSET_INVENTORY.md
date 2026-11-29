# FIZ™ — Asset inventory and audit

## 1. Supplied material (audited)

| Item | Location | Notes |
|---|---|---|
| Landing-page copy | `content/landing-page.pdf` (copied from `Downloads/FIZ/FIZ_Final_Evolution_Landing_Page.pdf`) | 8 sections, read in full. **Single source of truth.** Encoded verbatim in `src/data/content.ts`. |
| Studio product photos ×10 | `Downloads/FIZ/fiz-*.png` (1024×1536) | Olive studio set, tube with 2 tablets, background fruit with bokeh. |
| Multi-angle sheets ×10 | `Downloads/FIZ/360/fiz-*.png` (1448×1086) | Front / left side / back / cap views. Concept renders: the views disagree slightly with each other. |
| Archive | `Downloads/FIZ.zip` | Same 21 files as `Downloads/FIZ/`; file names and sizes match (not hash-compared). |
| Reference video | `references/FIz.mp4` (from `OneDrive/Documents`) | 1080×1920, 30 fps, 3.57 s, 107 frames. Screen recording with the animation in a 930×605 inset. Third-party (Monster) branding is **not** reused. |
| Loader storyboard | `references/FIZ_Loader_Storyboard.png` | 8-step storyboard plus the timeline. The loading screen built from it was removed on 2026-11-27; kept for reference only. |
| `FIZ_Loader_Closeup.jpg`, `FIZ_Dark_Hero_Reference.png` | — | **Not received.** Named in the brief but not included in the upload. The video frames and storyboard were used instead. |
| SPYLT reference site | — | Opened live in headless Chrome (2026-11-27) and screencast; findings are in the README. |
| CIAO Energy screen recording | `Videos/Screen Recordings/Screen Recording 2026-11-27 154316.mp4` | 1918×914, 30 fps, 19.7 s, read with OpenCV. Shows ingredient inspection, the curved product sweep and the flavour-stage formation. It shows no flavour switch, so that choreography follows the brief. Third-party branding and footage are **not** reused. |
| FIZ flavour-stage composition image | supplied in chat (not saved to the project) | Used as the composition reference for chapter 06. It shows an invented "Lemon Mint" flavour, which is **not** used; only the ten real flavours appear. |

## 2. Flavour mapping (verified visually against the printed flavour name)

| Flavour | Product photo | Multi-angle sheet | Accent |
|---|---|---|---|
| Apple | fiz-1.png | 360/fiz-1.png | #E32D38 |
| Green Apple (hero) | fiz-2.png | 360/fiz-7.png | #B6F536 |
| Lemon Ginger | fiz-3.png | 360/fiz-2.png | #FFD335 |
| Orange | fiz-4.png | 360/fiz-5.png | #FF7918 |
| Strawberry | fiz-8.png | 360/fiz-10.png | #FF4868 |
| Blueberry | fiz-5.png | 360/fiz-6.png | #6659E8 |
| Mixed Berry | fiz-6.png | 360/fiz-9.png | #D92183 |
| Pineapple | fiz-9.png | 360/fiz-4.png | #FFBE24 |
| Watermelon | fiz-10.png | 360/fiz-8.png | #FF5260 |
| Grape | fiz-7.png | 360/fiz-3.png | #A44DCC |

The mapping supplied in the brief was correct for all ten. Centralised in `src/data/flavours.ts`.

## 3. Production tools on the build machine

| Tool | Status | Used for |
|---|---|---|
| Node 24 / npm 11 | ✅ | React + Vite build |
| Python 3.13 + OpenCV 5 + NumPy + Pillow | ✅ | All image processing below (in place of Photoshop) |
| Google Chrome (headless, via puppeteer-core) | ✅ | Visual QA screenshots |
| Adobe Photoshop 2023 / Illustrator 2023 | Installed, **not used** | GUI-only; not scriptable non-interactively here. The equivalent work was done in OpenCV (below). |
| Blender 4.5.17 LTS (portable, Cycles + OptiX on GTX 1650) | ✅ downloaded 2026-11-27, **executed** | All CGI for chapters 02–05 (`production/blender/*.py`, see §4b). `fiz_tube_production.py` was not run. |
| After Effects | ❌ not installed | Compositing for 02–05 is done in code (canvas, CSS, Pillow) |
| FFmpeg 9 (imageio-ffmpeg build) | ✅ installed | Used by the Origin footage tool (`video_to_sequence.py`), removed with the Origin chapter in round 7 |
| Pillow 12 | ✅ | `encode_sequences.py`: WebP sequences, sprite sheets; `build_tablet_surface.py` |

## 4. Assets produced

| Output | Script | Method |
|---|---|---|
| `public/assets/brand/fiz-wordmark.svg`, `src/data/logo.ts` | `trace_logo.py` | Cylinder unwrap of the Green Apple photo, ink threshold, I\|Z hairline gap restored, contour trace, axis snapping, then hand-cleaned geometry. **IoU 0.98** against the photographic mask. |
| `public/assets/textures/label-<flavour>.webp` (2048²), `-1k.webp` and `-512.webp` (made for the round-5 hero's out-of-focus layers; unused since round 7) | `build_labels.py` | Wrap made from the supplied front, left and back photographs using inverse cylindrical projection and narrow edge joins. See section 7 for occluded and missing views. |
| `public/assets/products/<flavour>.webp`, `-sm.webp` | `prepare_photos.py` | Original photographs, web-optimised. |
| `public/assets/storyboards/<flavour>-sheet.webp` | `prepare_photos.py` | Multi-angle sheets, web-optimised. |
| `public/assets/fruits/<flavour>-bokeh.webp` | `prepare_photos.py` | Out-of-focus fruit segmented from the photo backgrounds (GrabCut seeded by colour-distance and Lab b* hints, soft alpha). |
| `public/assets/environment/leaves-*.webp`, `light-*.webp` | `prepare_photos.py` | Foliage and sun shafts cut from the supplied images. (The `origin-*.webp` apple crops and `origin_frames.py` were removed with the Origin chapter, round 7.) |
| `public/assets/textures/tablet-color.webp`, `tablet-bump.webp` | `make_tablet_texture.py` | Procedural speckled pressed-powder texture, colour-matched to the photographed tablets (retired v1 chapter 04 stage). |
| `public/assets/textures/tablet-green-apple.webp` (1024²), `tablet-green-apple-height.webp` (512²) | `build_tablet_surface.py` | Round 7, chapter 03 (Benefits). The Cycles films' tablet shader (`fizlib.tablet_shader`, speck `#86ad35`) ported to seamless textures: noise-ramped base `#d6cfbb`→`#e8e3d4`, green flecks and tan crystals at the films' density, grain/pit/fleck relief for bump mapping. |
| `references/frames/*` | `extract_frames.py`, `crop_reference.py` | Frame study of the reference video. |
| `public/assets/textures/cap-<flavour>.webp` (512²) | `build_caps.py` | The printed disc on the cap top was extracted from its sheet using the coloured ring and a circular alpha mask. The texture retains the source colours. |
| `public/assets/products/poster-<flavour>.webp` | dev page `src/dev/tubeTest.tsx` (`?f=<id>&bg=none`), captured in headless Chrome | Transparent stills of the corrected real-time tube, shown while the 3D scene loads. |
| `public/assets/ingredients/fruit-{green-apple,mixed-berry,pineapple}-{d,m}.webp` | `build_fruit_crops.py` | Retired chapter 04 portrait art crops. |
| `public/assets/products/pack-<flavour>.webp` | `prepare_packshots.py` | Front-view cutouts with tablets from the supplied product sheets. |
| `public/fonts/*` | (self-hosted from `@fontsource-variable/*`) | Round 4. Libre Franklin (display, italic + roman), Geist, Geist Mono - latin variable WOFF2, SIL OFL licences included. Round 5: Archivo italic (wdth 62-125 + wght axes, `@fontsource-variable/archivo` 5.3.0, OFL) for the condensed hero headline. |

### 4b. CGI for chapters 02–05 (rendered with Blender Cycles, 2026-11-27)

| Output (`public/assets/cgi/`) | Script (`production/blender/`) | Content |
|---|---|---|
| ~~`origin-orchard/*`, `origin-apple/*`, `origin/*`~~ | ~~`origin_orchard.py`, `origin_apple.py`, `build_origin_plates.py`, `video_to_sequence.py`~~ | **The Origin chapter was removed in round 7 (2026-11-28)** on request, with its shipped plates and these scripts. The supplied photographs and the approved storyboard remain in `production/source/origin/`. |
| `evolution/{d,m}/0000-0149.webp` | `evolution_transform.py` | Golden ACV liquid disc (oscillation modes + noise), droplets, micro-bubbles → crystallisation front → speckled tablet |
| `moment/{d,m}/0000-0149.webp` | `moment_dive.py` | Tablet above water, rippling surface, camera dive, ~12 000 analytic bubbles (point cloud), dye volume, green tint |
| `plates/{acv,effervescent}-{d,m}.webp` | `ingredient_plates.py`, `moment_dive.py` | Retired chapter 04 capsule-window plates |
| `eras/era-tradition.webp`, `era-everyday.webp` | `encode_sequences.py` (crops of the sequences) | Eras II and III of chapter 08 (era I: see §4) |
| (not shipped) `sprites/*.webp` | `ingredient_sprites.py` | v1 chapter 04 turntables; `encode_sequences.py --sprites` |
| `manifest.json` | `production/scripts/encode_sequences.py` | Frame lists and sizes for the players |

Masters: `production/renders/` (PNG, ~490 MB). Re-render: `python production/blender/render_queue.py <blender.exe>`;
re-encode: `npm run cgi:encode`. No stock imagery, third-party models, textures or HDRIs were used.

Regenerate everything with `npm run assets`. It expects the original `../FIZ` folder next to the
project.

## 5. Known limitations and missing assets (stated plainly)

1. **The supplied angle sheets leave a blind side.** Exact right-side print and the art behind the tablets require the original dieline or unobstructed product angles. The source request and comparison are in section 7.
2. **Back-panel print comes from the supplied sheets.** The website retains the reference print as part of the texture. Ingredient descriptions in the chapter use the approved website copy.
3. **The Origin chapter was removed** (round 7). Section 6 is kept as a record of how it was built.
4. **The amber insert and underwater shot use existing Blender Cycles CGI.** Section 7 describes the added apple and fruit imagery.
5. **The fruit visuals illustrate flavour inspiration.** The chapter includes the approved descriptions and a short note beneath the selector.
6. **No store exists**, so "Shop Now" scrolls to the collection until `SHOP_URL` is set in
   `src/data/content.ts`. No prices, ratings, stock or checkout were invented.

## 6. Origin storyboard — built from the supplied plates (round 6, 2026-11-28)

> **Historical record.** The Origin chapter was removed from the site in round 7 (2026-11-28) on
> request; the compositor, plates and scripts below no longer exist in the project.

The approved six-frame storyboard (`production/source/origin/storyboard-approved.png`) is now
implemented from five photographic plates supplied with it. No continuous film or 3D model was
supplied, so the chapter is one scroll-driven shot composited live from these stills. A supplied
film master still takes precedence automatically (see *Upgrades* below).

### Supplied plates (saved to `production/source/origin/`)

| File | Content | Used for |
|---|---|---|
| `plate-01-apple-whole.png` | Granny Smith, front, stem up, cut out on pure black, 1841 × 1628 | Frames 01–03 (whole apple, turn, roll, the four cuts) |
| `plate-03-apple-slices.png` | 7 floating pieces of a sliced green apple, vertical stack, on ~#090909, 1365 × 2048 | Frame 03 (five pieces) |
| `plate-04-seed-macro.png` | Seed-star macro, full-bleed flesh, 1732² | Frame 04 |
| `plate-05-amber-ribbon.png` | Amber glass-like liquid ribbon (CGI) on black, cut by two frame edges, 1732² | Frame 05 |
| `plate-06-amber-wave.png` | Amber liquid wave, #121212 top, 1501 × 1125 | Frame 06 |

The screen recording of the current Origin section mentioned in the brief was not attached; the
live site was inspected in Chrome instead.

### Method

`npm run origin:plates` (`production/scripts/build_origin_plates.py`, OpenCV + Pillow) grades
every plate onto display black `#000` (noise floors removed, mattes in alpha, RGB premultiplied
over black, WebP `exact`), so there is no visible rectangle, grey or border on the stage:

- **Apple:** silhouette matte, and a per-row silhouette profile (512 rows) of the solid interior.
- **Slices:** the 7 pieces are segmented. Pieces 4/5 and 6/7 touch, and in both pairs the upper
  piece is in front, so pieces **1, 2, 3, 4 and 6 are complete**. That gives exactly five pieces
  (two end caps and three slices) without inventing a pixel. Piece 4's rim is fitted where it
  touches piece 5; piece 6's peel edge is found by hue (peel H≈39–41 against piece 7's shadowed
  face, H≈32–35). They are rotated 90° clockwise (cut planes vertical, stem-end cap on the
  right, as in the storyboard) and packed into an atlas with 40 px black gutters.
- **Ribbon:** rotated 90° counter-clockwise so its cut edges sit off screen, and it rises from
  the lower left to the upper right as in frame 05. The matte comes from luminance (translucent
  liquid lit on black).
- **Wave:** the #121212 top is keyed to `#000`; the liquid body stays opaque.

`src/components/cgi/OriginPlates.tsx` composites them in one WebGL2 canvas. It is driven only by
the chapter's existing ScrollTrigger progress, drawn on the shared GSAP/Lenis ticker, and only when
the frame changes. Nothing runs on a clock: forward scroll advances the shot, reverse reverses it,
a stopped scroll holds it. `src/components/cgi/originFilm.ts` holds the choreography: monotone
cubic keyframes with continuous velocity through every waypoint, timed around the approved text
windows. No visual sits under the copy that is on screen.

| Scroll | Beat | Technique |
|---|---|---|
| 0–13% | Whole apple right of the title | Low-key screen-fixed key light from the upper right |
| 13–28.5% | Turn + push-in to the stem-well macro | Body-of-revolution turn: the peel slides along each row's circle of latitude inside the fixed silhouette. The studio shading is held fixed (mip ratio). The turn eases out toward the limbs and near the stem and calyx, so no rim pixel is ever stretched |
| 28.5–33% | The apple pulls back and rolls onto its side (stem right) | 2D roll, 1.6 px motion blur while fast |
| 33–35% | Four planes part the apple | The apple's own photo, cut into five bands that travel to the pieces' places |
| 34.6–36% | The five pieces resolve | 1.2%-of-scroll dissolve to the slice photograph |
| 37.2–41.2% | The row glides left (once the *nature* paragraph has gone) | — |
| 41–57% | Row on the left, *generations* on the right | Gaps widen slowly |
| 56.8–60.5% | Track right into the seeded face | Short dolly + 8 px defocus, focus pull onto the seed macro (12 px → sharp) |
| 60–70% | Seed macro on the right, *time* statement on the left | Cream grade, light falloff from the seeds, slight perspective |
| 65.5–75.8% | The amber ribbon rises in front of the receding macro, then its crest sinks below the *taste* paragraph | Scroll-phased refractive flow warp |
| 83.5–100% | The amber wave rises along the bottom and settles under the closing statement | Crest undulation that settles, depth darkening below the surface |

Phones (portrait) use their own keys: the apple opens above the title, then the shot plays in the
lower third, below the copy, which on phones fills the 31–62% band. Under reduced motion, six still
compositions dissolve into each other inside the text gaps. Without WebGL2 the chapter stays the
typographic black studio it was before. The plates are prefetched in the background preloader (P2,
after the hero entrance) and uploaded to the GPU in idle slots: ~1.1 MB desktop, ~0.6 MB phones.

### Browser comparison (Chrome, production build)

[Comparison sheet 1440 × 864](qa/origin-storyboard/comparison-1440.jpg) ·
[1920 × 1080](qa/origin-storyboard/comparison-1920.jpg) ·
[desktop filmstrip](qa/origin-storyboard/filmstrip-1440.jpg) ·
[phone filmstrip](qa/origin-storyboard/filmstrip-390.jpg) ·
[reduced motion](qa/origin-storyboard/reduced-motion-1440.jpg)

| Checkpoint | Storyboard | Live |
|---|---|---|
| [10%](qa/origin-storyboard/origin-10.png) | Wet Granny Smith right of the headline | Matches the placement, size and low-key light. The apple is dry and has no wet floor reflection |
| [25%](qa/origin-storyboard/origin-25.png) | Close-up of the turned apple, stem well, headline | Matches the crop (stem well, apple off the right and bottom edges). The approved timeline shows the *nature* paragraph here, not the headline. Dry peel |
| [40%](qa/origin-storyboard/origin-40.png) | Five thick slices on the left, *generations* on the right | Five pieces on the left. The *generations* paragraph starts at 41% (approved timing), so 40% has no copy. The pieces are thinner and more separated than the storyboard's, and seeds show only as small slits |
| [60%](qa/origin-storyboard/origin-60.png) | Big seeded slices on the right, *time* statement on the left | The seed macro on the right. The *time* statement starts at 61% (approved), so 60% has no copy. A frontal macro, not 3/4 slices |
| [75%](qa/origin-storyboard/origin-75.png) | Amber liquid sweeping through the frame beside the *time* statement | The *time*→*taste* handover (approved timing). The ribbon's crest sits low on the right under the incoming copy; the storyboard composition is at 70–72% |
| [95%](qa/origin-storyboard/origin-95.png) | Closing statement over an amber wave | Matches. The storyboard wave rises higher at the frame edges and carries more bubbles |

Measured (Chrome headless, wheel scrolling through the chapter, 1440 × 864 at DPR 2, production
build, 3 runs each): plates on p95 14–21 ms, 14–26 frames over 20 ms; plates blocked p95 14 ms,
12–19 frames over 20 ms. The compositor's cost is inside run-to-run noise. A ~220 ms stall occurs in
both modes, so it does not come from this chapter. Phone profile (390 × 844, DPR 3): p95 7 ms, 0 frames over
20 ms. No console errors.

### Remaining differences (honest)

1. **No condensation.** Plates 01 and 03 are dry, and there is no wet reflective floor under the
   apple (frame 01). Droplets were not painted or generated.
2. **The turn is 2.5D.** The peel turns up to ~29° inside the photo's fixed silhouette. The stem and
   outline stay put (correct for a near body of revolution), but the far side is never revealed.
3. **Two photographs, not one apple.** The whole apple (01) and the slices (03) are different
   fruit. The split happens on the whole apple's own photo, then dissolves within 1.2% of scroll
   into the slice photograph. Colour and peel pattern differ slightly, the cap has no stem, and the
   cut faces show cores rather than the storyboard's clear brown seeds.
4. **Frame 04 is a frontal seed macro** (graded from yellow to cream), reached by a focus pull,
   not one continuous camera move across 3/4 slices.
5. **The liquids are stills given motion.** The flow is a scroll-phased refractive warp, not a
   fluid simulation. The ribbon has no droplets or bubbles and does not wrap the apple.

### Upgrades: what would close the gaps

Drop a replacement into `production/source/origin/` under the same name and run
`npm run origin:plates`; framing, grading and mattes are recomputed. A continuous master
replaces the whole composite: `npm run origin:film -- production/source/origin-nature.mp4 --width
1600 --fps 30 --max 180` writes the `origin-nature` sequence, and the chapter then plays it instead
(spec: text-free, silent, 2880 × 1728 (5:3), 30 fps, six seconds, display-black `#000` studio, the six
beats at 0/0.9/1.8/3.0/3.9/5.1 s).

| # | Asset | Frames | Spec | Google Flow prompt |
|---|---|---|---|---|
| A | Wet whole Granny Smith (replaces plate 01) | 01–03 | Same pose as plate 01: front view, stem up, centred, whole silhouette, ≥ 3000 px, PNG/TIFF, pure `#000`, no floor. Optional: a 36-frame turntable (10° steps, locked camera and light) for a true turn | "Luxury food commercial still. One real Granny Smith apple, front view, stem up, centred, on seamless pure black. Fine natural condensation droplets and pores across the green peel, brown stem, soft key light from the upper right, controlled rim light, low-key shadows. Whole silhouette in frame, no surface, no reflections below, no text." |
| B | The same apple, five pieces (replaces plate 03) | 03 | Four parallel cuts perpendicular to the core → exactly 5 thick pieces (two caps, three slices) floating in a horizontal row, stem end right, 3/4 side view so the near faces show cream flesh and brown seeds, clear gaps, ≥ 3000 px wide, pure `#000` | "Same Granny Smith apple cut by four clean parallel planes into exactly five thick pieces floating in a horizontal row with even gaps, stem end on the right. Three-quarter side view: creamy-white flesh, natural core and glossy brown seeds on the near faces, condensation on the green peel. Pure black studio, same lighting as the whole apple. No knife, no hands, no fragments." |
| C | Seeded face, 3/4 macro | 04 | One cut face, seeds sharp, peel ring visible, ~30° off-axis, ≥ 3000 px, black falloff | "Extreme macro of a freshly cut Granny Smith slice, three-quarter angle: moist cream flesh with fine radial fibres, five glossy brown seeds in their star-shaped cavities, a thin ring of green peel with droplets, neighbouring slices soft behind. Low-key light falling off to pure black. Luxury commercial film still." |
| D | Amber ribbon with droplets (clip) | 05 | 4–6 s, 30 fps, on pure black (or with alpha), the ribbon rising from lower left to upper right and curling down, no frame-edge cuts | "One continuous translucent amber apple cider vinegar ribbon rising from the lower left and curling at the upper right before rolling down, physically believable refraction, golden specular ridges, surface tension and a few droplets and fine bubbles, on seamless pure black. Slow motion, locked camera, no text." |
| E | Settling amber wave (clip) | 06 | 3–4 s, 30 fps, edge-to-edge wave along the bottom third, crests higher at the frame edges, settling to a hold; top two-thirds pure black | "Surface-level macro of a broad amber apple cider vinegar wave rolling edge to edge along the bottom of a pure black frame, transparent gold with bright highlights and small bubbles, crests a little higher at both edges, slowly settling into a calm hold. Top of the frame stays pure black. No text." |

## 7. Ingredients redesign and package verification

The [six-panel storyboard](qa/ingredients-storyboard.png) sets out the opening, seed macro, amber-to-fruit transition, fruit selection, waterline and closing composition. The [Chrome comparison](qa/ingredients-browser.jpg) shows the rendered Ingredients shots on desktop and mobile. The whole chapter uses the shared scroll timeline. The ingredient index scrolls to the corresponding shot and all ten flavour choices update the fruit visual. The short-height layout keeps the opening action above the ingredient index.

### Assets used

- [Product angle audit](qa/product-accuracy.jpg) pairs the ten supplied sheets with thirty Chrome captures of the shared tube and the actual cap texture. The caps include the reference horizontal rings and ribbed grip. The signed-off tube height and scene transforms were retained. All ten transparency fallback posters were regenerated from the same master.
- The front, left and back wrap use inverse cylindrical projection from the supplied pixels with narrow joins outside the primary print. All printed words, marks, colours and fruit are taken from those sheets. No separate typography or artwork was laid over the packaging. The lower front corner obscured by tablets and the unphotographed right side rely on adjacent or mirrored supplied artwork. At grazing side angles some front or rear print and the seam do not line up with the independent concept renders. These areas require flat art for exact reproduction.
- `public/assets/ingredients/inside-acv-{d,m}.webp` and `inside-<flavour>-{d,m}.webp` are the apple and ten fruit plates, generated with built-in ImageGen and compressed for the web. The ACV plate is 1586 × 992 on desktop. The fruit crops come from two matching studio contact sheets at 512–630 px square and are presented on black. The fruit selector shows flavour inspiration.
- The amber insert and tablet underwater shot use source ranges of the existing Blender Cycles Evolution and Moment sequences. They scrub from the website's ScrollTrigger timeline. The apple and fruit plates use cinematic camera moves over still photography-style images. The amber insert dissolves in as a separate macro angle.

### Source material needed for exact fidelity

| Requested asset | Required framing and delivery | Implementation impact |
|---|---|---|
| `fiz-<flavour>-print-wrap` and `fiz-<flavour>-cap-print`, for all ten variants | Actual flat, print-ready wrap and overhead cap artwork in vector PDF/AI or layered PSD. A lossless PNG with at least 4096 px on the long edge is acceptable. Supply full perimeter, seam and bleed marks, true physical dimensions and colour values. Use transparent or flat clean backgrounds; no baked studio highlights or perspective. Static. Use the original design files. | Replaces the inferred right-side and tablet-obscured portions and removes reconstruction seams. Preserves the supplied lettering, shapes and exact wrap coverage. |
| `fiz-<flavour>-right` and `fiz-<flavour>-right-quarter`, if the dielines are unavailable | One unobstructed orthographic or long-lens 90-degree right angle and one right-front 45-degree angle of each upright tube. Full cap and base visible, centred on neutral grey with balanced diffuse light. At least 3000 px tall, TIFF or PNG. Static. Supply physical product photos. | Verifies right-side fruit and print positions hidden behind the turn in the current sheets. |
| `fiz-tube-measurements` | Master body and cap heights and diameters, shoulder/base shape, rib profile and count, material/finish and one scale reference. Drawing or straight orthographic reference. Static. | Resolves small proportion and finish differences that cannot be established from perspective pack renders. |
| `ingredients-acv-continuous.mov`, for a single continuous liquid shot | 3840 × 2160 or 2880 × 1800, 24–30 fps, 4–6 seconds. ProRes MOV preferred or lossless PNG sequence. Three-quarter macro, wet Granny Smith core at the right, transparent golden flow low in the foreground, the left third and studio edges display black. Slow push into the seeds while the vinegar ribbon moves coherently across the low frame and settles. | Replaces the separate apple plate and amber insert with one continuous shot. |

**Continuous ACV generation prompt.** High-end food commercial macro on pure display black. Film one wet Granny Smith cross-section at the right with visible brown seeds, translucent cream flesh and tiny surface pores. Use a slow three-quarter camera push. One transparent amber vinegar ribbon flows left to right beneath the apple with a believable meniscus, refraction and restrained droplets. Keep the left third dark for copy. Continue the same shot as the surface settles. No packaging, text, overlay, camera cut or opaque gold shape.

### ImageGen prompt set

The following built-in ImageGen prompts produced the Ingredients plates. Packaging assets use the supplied references.

#### Apple cider vinegar macro

> Use case: ads-marketing. One high-resolution landscape clean plate for a premium black FIZ ingredients film, pharmaceutical-quality natural food macro photography. A single wet Granny Smith cross-section seen at a low three-quarter angle, sharply resolved brown seeds in a natural core and creamy pores, with a second thin slice behind. A thin translucent golden apple cider vinegar ribbon and tiny realistic droplets curling low across the foreground in front of the cut fruit. Physically believable meniscus, water caustics, controlled amber rim light, natural green peel. Place all fruit and liquid primarily in the right two thirds, the left one third fades organically to true seamless display black. Medium-tight framing with space around the upper fruit, and an unlit black studio outside the localized highlights. Horizontal 16:10 frame, highest resolution available. One uninterrupted photo, no graphic framing, labels, writing, bottle, people or logos.

#### Orchard and citrus plates

> Use case: ads-marketing. Create a single perfectly 2-by-2, equally divided square contact sheet of exactly four distinct commercial fruit macro photographs, for cutting at the exact horizontal and vertical midpoint. Four completely independent scenes with pure black backgrounds and very wide black safety margins within each tile, no gutters, frames, panels, words, numbers or overlap across quadrants. Upper left red apple, a red whole apple and fresh red-skinned cross-section. Upper right Granny Smith, one green apple and a green-skinned wedge. Lower left yellow lemon cross-section and fresh ginger roots. Lower right orange with a juicy halved orange. Each subject sits precisely centered in its own quadrant and uses about 72 percent of tile width and height. Photoreal high-end studio advertising, wet flesh, genuine small pores and droplets, directional softbox highlights, rich natural hues and clean black edges. Produce the largest square high-resolution source possible, preserving detail within each tile.

#### Berries and tropical plates

> Use case: ads-marketing. Make one 3-column by 2-row contact sheet of six equally sized luxury fruit macro photos. Exactly equal tiles, divided at the one-third and two-thirds x coordinates and the one-half y coordinate. Landscape 3:2 high resolution, each tile square. Each tile contains ONE independent centered fruit scene and merges into pure display-black well inside its tile boundaries. Entirely black surrounding margins in each tile, no borders, no words, no graphics or overlap between tiles. Upper left wet ripe red strawberries, one halved. Upper middle dusty-blue blueberries with intact natural calyxes. Upper right a mixed berry cluster with raspberry, blackberry and blueberry. Lower left pineapple wedge and a small part of the crown. Lower middle red watermelon wedge with rind and natural black seeds. Lower right a cluster of purple grapes with a small leaf. Natural edible morphology, real photographic macro texture, studio directional lighting, dimensional reflections. Fill roughly 72 percent of each square width and height. Produce the largest landscape high-resolution source possible.

## 8. Targeted Hero, Benefits and Ingredients corrections

The brief references three screenshots. The attachment contained the brief text. The before images record the original local site with the actual 3D Hero settled. The comparison includes the three Benefits states and all Ingredients categories. [Desktop before and after](qa/targeted-corrections/desktop-comparison.jpg) · [Mobile before and after](qa/targeted-corrections/mobile-comparison.jpg)

| Area | Files | Implementation |
|---|---|---|
| Hero | `src/components/sections/Hero.tsx`, `HeroWordmark.tsx`, `src/styles/hero.css` | Moves the headline and the CTA into the lower negative space, with a stacked portrait layout. The background uses the existing `LOGO_PATH` at 91% of the viewport width on desktop and 94% on phones. GSAP advances dash segments along the three original letter paths and moves the stroke gradient. The ambient timeline pauses offscreen and reduced motion keeps the static wordmark. `HeroScene.tsx`, the copy entrance cues and packaging are preserved. |
| Benefits | `src/components/sections/Benefits.tsx`, `benefitMedia.ts`, `src/data/content.ts`, `src/styles/sections-v2.css`, `src/components/three/scenes.ts` | Three scroll-scrubbed compositions use a camera lift over a drinking glass, a masked prism reveal, and a gentle turn on the existing Green Apple product poster. Copy and ingredient controls stay keyboard-accessible. |
| Ingredients | `src/components/sections/Ingredients.tsx`, `ingredientMedia.ts`, `src/styles/sections-v2.css` | Camera push across the apple and optical glass, a directional reveal across grounded flavour still lifes, and a lateral scan and subtle light sweep across dry tablets. The liquid insert and underwater sequence are absent from this section. The ingredient copy, selector, and scroll navigation are preserved. |
| Media loading | `src/lib/preload.ts` | Prefetches the opening Benefits plate and key Ingredients plates after the existing Hero entrance. Portrait WebP variants reduce the transfer size. |

### Benefits copy awaiting approval

[The supplied landing-page PDF](../content/landing-page.pdf) describes the ritual, dissolvable tablet format and flavours. The supplied packaging views are visual references and did not provide claim-specific substantiation. No product-specific evidence or approved consumer wording for the three requested themes was located in the workspace. The live Benefits section uses neutral development copy.

| Theme from the brief | Status | Neutral scene copy used |
|---|---|---|
| Bloating and digestive comfort | Pending product-specific substantiation and approved wording | A moment of anticipation |
| Cravings and appetite management | Pending product-specific substantiation and approved wording | A familiar tradition |
| Weight management | Pending product-specific substantiation and approved wording | Ten fruit flavours |

### Assets and remaining source material

- `public/assets/benefits/{glass,prism,stage}-{d,m}.webp` contains three ImageGen photographic compositions exported as 1586 × 992 desktop plates and 880 px-wide mobile plates. The Green Apple tube in the third scene is the existing transparent render of the source-backed product.
- `public/assets/ingredients/detail-{acv,formula,<flavour>}-{d,m}.webp` contains the new apple and dry-tablet macros and ten flavour still lifes. The lighting and camera treatment animate the plates. The dry-tablet plate illustrates the supplied tablet form and surface. Fruit crops are 512–627 px wide at source.
- Exact wrap accuracy at the obscured corners and unseen side still depends on the dielines and angles listed in section 7. No packaging assets were regenerated in this revision.
- For a camera-native replacement of the illustrative tablet shot, supply `fiz-tablets-dry-macro.tif` or a lossless PNG at 3200 × 2000 or higher. Photograph two original unmarked dry tablets on black slate at a low three-quarter angle. Place the flat tablet and a second leaning tablet in the right two thirds. Keep the left third unlit and photograph the actual tablet pores, thickness, bevel and flecks with a narrow white raking light. A locked frame works with the current scroll treatment. An optional ProRes shot can capture the same composition with a 4-second lateral camera move and a restrained light pass. The dry-tablet prompt below describes the illustrative version.

### Verification

Chrome checks exercised the original 3D Hero entrance, active logo stroke, CTA visibility, Benefits and Ingredients scene navigation, all ten flavour selections and the absence of a sequence canvas from Ingredients. The local checks covered 1440 × 900 desktop, 900 × 900 tablet, 390 × 844 portrait, 360 × 640 compact portrait and prefers-reduced-motion. Type-check and production build passed. This folder supplies no lint command or Git metadata.

### ImageGen prompts

Seven production sources were created with built-in ImageGen. Their finished project paths are listed above. The packaging does not appear in the generated plates.

#### Ingredients apple and optical glass

> Use case: ads-marketing. Produce one landscape high-resolution photographic clean plate for a luxury black editorial food campaign. A thin upright translucent Granny Smith apple cross-section with cream flesh and brown seed chambers, seen through and beside one clear precision-cut rectangular optical glass block, plus one small piece of dark natural green apple skin near the base. Macro three-quarter view from slightly below the seed core. Glass refraction creates a narrow warm amber caustic line on polished black slate; the slice is genuinely dry with skin pores and naturally moist fruit flesh. The apple and glass are centre-right, most of the left thirty percent falls to deep black. A sharply focused cut surface and layered optical depth, realistic studio softbox reflections, black backdrop and edges. Do not include any splash, stream, liquid blob, produce label, tube, package, text, body or logos. Rest all objects on the slate. 16:10 horizontal, largest available resolution.

#### Ingredients dry tablet

> Use case: ads-marketing. One high-resolution landscape still for premium product macro advertising. On black honed slate at the right, two flat, wide, unmarked effervescent tablets with bevelled edges are arranged as a deliberate still life: one rests flat and one leans securely across its rim. Authentic pressed chalky ivory material with small warm tan and olive flecks, fine pores and real tactile grain, no capsule shell and no score marks. At a low three-quarter angle, a narrow white softbox rakes across the rims and powder texture. A subtle restrained lime bounce and black studio with a deep negative area at left. Entirely dry, no water, no bubbles, no floating objects, no packaging, no lettering, no graphics. Landscape 16:10, highest resolution possible.

#### Benefits glass

> Use case: ads-marketing. One landscape high-resolution premium editorial beverage ritual photograph. On polished wet-looking black obsidian with no puddles, an elegant straight-sided heavy-base clear tumbler holds calm clear water. Rested at centre-right. Side-on low interior studio angle with a single thin cool white reflected highlight, fine caustics pooled low on the horizontal surface. Frame as one precise architectural composition with real dimensional glass, deep black left negative space and a perfectly black studio outside the key light. Subtle cinematic depth of field. No coloured beverage, bubbles, ice, ingredients, package, model, human anatomy, words, icon or watermark. Gentle modern design, product-campaign quality, landscape 16:10.

#### Benefits prism

> Use case: ads-marketing. One high-resolution horizontal photograph for a luxury black editorial product campaign. Two wide, physically plausible precision-cut clear glass prisms resting in line on a matte black studio table; long diagonal top edges observed at macro three-quarter high angle. A narrow beam breaks through the outer prism in a controlled muted chartreuse and silver-white caustic, strong tactile refractive depth, believable reflections and one clearly sharp facet. Work sits mostly in the left half, with soft black negative space on the right. Rich black and white, only a subtle lime spectral line, realistic optical studio photography, no blue or magenta glow, no message, no package, no human, no text, no water. 16:10 high resolution.

#### Benefits product stage

> Use case: ads-marketing. One high-resolution landscape empty production background for a luxury wellness still life, pure black studio. Seen from a low eye-level front three-quarter camera angle with a dark graphite polished platform extending across the frame. Thin silver horizontal reflected light just below the centre-right, diffused softbox from above right, a narrow dark graphite-to-black tonal step, tactile fine grain, realistic reflection. The main place to set an upright product is an unobstructed area right of centre. Large black negative space left. Avoid props, materials arranged as rings, scenery, lens flare, floating objects, text, signs, water and products. Seamless cinematic black. Landscape 16:10.

#### Ingredients orchard and citrus

> Use case: ads-marketing. Build a mathematically even 2-by-2 square contact sheet of four different fruit scenes to be cropped into four independent photos, without lines, writing or gutters. Top-left Red Apple, top-right Granny Smith Green Apple, bottom-left sliced Lemon with Ginger root, bottom-right cut and whole Orange. All are polished, realist, still-life macro photographs of cut fruit resting in physical contact on charcoal slate with real soft shadows; composed from a slightly overhead 45-degree angle with a dark neutral surface filling the frame. Create tactile fruit flesh and gloss, not excessive drops. The arrangement in each tile lies horizontally along the base of the shot, with cropped dark edges behind and around it. Use dark natural vignette, strong side-light from upper left and deep black background. No floating fruit, plates, borders, shelves, packing, writing, logos, people or hands. The fruits are central to their own quadrants and no individual artwork crosses its quadrant. Maximum available resolution, square.

#### Ingredients berries and tropical fruit

> Use case: ads-marketing. Generate one precise 3-column by 2-row contact sheet to be cropped into six photo assets, no lines, no words. Upper row from left red strawberry with one cut berry, blueberries with authentic natural bloom and calyxes, mixed berries with raspberry, blackberry, blueberry. Lower row from left fresh pineapple wedge and skin, watermelon wedge with green rind and real dark seeds, purple grapes with stems. Each scene is a physically grounded sculptural arrangement on dark charcoal slate with soft contact shadows, photographed from 45 degrees above; clean high-end taste campaign, believable glassy surface moisture and microscopic fruit texture. Side-lit from upper left with black studio surrounding each subject. Give all quadrants a dark safety margin, never let elements cross between tiles. No floating objects, standalone seamless-background cutouts, plates, hands, packaging, lettering, water splashes, panel dividers, or icons. Maximum available resolution, landscape 3:2.

### Ingredient photography

Ingredients serves full-color WebP photographs, up to 1680 px on desktop and 900 px on mobile.

| Image | Source |
|---|---|
| Fresh apple | [Maria Lysenko](https://unsplash.com/photos/green-apple-fruit-on-black-background-JTOfU0H8paA), [Unsplash License](https://unsplash.com/license) |
| Apple cider vinegar detail | [Veganbaking.net](https://commons.wikimedia.org/wiki/File:Apple_Cider_Vinegar_(4108653248).jpg), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) (cropped WebP adaptation under the same license) |
| Apple | [Engin Akyurt](https://unsplash.com/photos/a-red-apple-floating-in-water-with-bubbles-H4qh5ShJBf8), [Unsplash License](https://unsplash.com/license) |
| Green Apple | [Engin Akyurt](https://www.pexels.com/photo/green-apple-with-black-background-9893810/) |
| Lemon Ginger | [Gundula Vogel](https://www.pexels.com/photo/fresh-ginger-and-lemon-slices-on-dark-background-30431321/) |
| Orange | [Any Lane](https://www.pexels.com/photo/slice-of-fresh-ripe-orange-on-black-surface-5945608/) |
| Strawberry | [Inyong Nation](https://www.pexels.com/photo/photo-of-a-strawberry-on-black-background-7512772/) |
| Blueberry | [Engin Akyurt](https://www.pexels.com/photo/blueberry-close-up-23938960/) |
| Mixed Berry | [Karyna Panchenko](https://www.pexels.com/photo/strawberries-and-blackberries-18637667/) |
| Pineapple | [Mauricio Vanegas](https://www.pexels.com/photo/close-up-of-a-pineapple-19146424/) |
| Watermelon | [Huda Qadafi](https://www.pexels.com/photo/watermelon-slices-on-black-background-16682100/) |
| Grape | [Hero 011](https://www.pexels.com/photo/grapes-on-black-background-3616089/) |
| Effervescent Formula | [Sam Mai, sparkling water macro](https://www.pexels.com/photo/a-close-up-shot-of-a-glass-of-sparkling-water-13723906/) |
| Tablet detail | [Engin Akyurt, a tablet dissolving in water](https://www.pexels.com/photo/clear-drinking-glass-with-water-10965801/) |

The Pexels photographs are used under the [Pexels License](https://www.pexels.com/license/).
