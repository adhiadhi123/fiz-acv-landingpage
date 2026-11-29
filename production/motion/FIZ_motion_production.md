# FIZ™ — Motion production guide

**Status (2026-11-27):** chapters 02–05 are now produced as Blender Cycles CGI on the build
machine (`production/blender/`, see the README *CGI pipeline*). The notes below on sections 3–4
describe the earlier real-time version and remain as an upgrade path (e.g. FLIP fluid simulation,
filmed orchard plates). After Effects is still not installed. The website already ships
real-time WebGL versions of every sequence. The deliverables below are for a motion studio to
replace or extend them with offline renders. **No video assets are wired in yet.** Each section
gives the target file name and the code change needed to use it.

---

## 1. Opening logo reveal (removed)

The loading screen and its logo reveal were removed on 2026-11-27. The site now opens directly
on the hero, so no intro video or After Effects master is needed. The reference study material
is still in `references/` (`FIz.mp4`, the storyboard and `references/frames/`).

---

## 2. Hero product turntables and stills (Blender)

Run `production/blender/fiz_tube_production.py`. It builds the same master geometry as the
real-time model and renders:
- `production/renders/<flavour>-{front,three-quarter,side,back}.png`, transparent and 2048 px
- `<flavour>-turntable-####.png`, 72 frames

To turn the turntable frames into a scrubbable WebM sprite for low-power devices:

```bash
ffmpeg -framerate 24 -i production/renders/green-apple-turntable-%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -crf 32 -b:v 0 public/assets/videos/green-apple-turntable.webm
```

---

## 3. Section 05 — "The Moment of FIZ" (liquid simulation)

The shipped version is real-time: a transmissive liquid (IOR 1.333), a rippling meniscus,
instanced silvery bubbles and a dissolving tablet, all driven by scroll.

**Offline upgrade (Blender 4.x, FLIP Fluids add-on or Mantaflow):**
- **Glass.** Use the same profile as `GLASS` in `src/components/three/Glassware.tsx`
  (r = 0.79–0.87, h = 2.3), with a Principled glass shader (IOR 1.5, roughness 0.02).
- **Water.** Use FLIP Fluids at resolution 300 with surface tension. For the tablet, use a
  rigid body (`getTabletGeometry`, r = 0.31, h = 0.08) dropped from 1.6 units.
- **Effervescence.** Add a FLIP whitewater bubble emitter on the tablet surface. Ramp emission
  from 0 to 2000 bubbles/frame between frames 20 and 40, and decay it by frame 120. Shrink the
  tablet's scale over frames 40–140.
- **Colour reveal.** Keyframe the volume absorption colour from clear to `#C8EF7A` (Green Apple)
  over frames 140–200.
- **Render.** Cycles, 1024 spp, 1920×1080, 30 fps, 8 s. Export a WebM with ffmpeg and map scroll
  progress to `video.currentTime`.

---

## 4. Section 02 — "Nature in Motion" film (missing asset, round 4)

Chapter 02 is built around one supplied film, scrubbed by the scroll (forward, backward, holding
when the scroll stops). **It has not been supplied yet;** until it is, the chapter plays as a
typographic black-studio chapter and shows no substitute fruit.

| Item | Spec |
|---|---|
| Subject | One real green apple (Granny Smith type), fine water droplets, in a seamless black studio |
| Action | 1 suspended / slow turn → 2 camera approaches → 3 the apple separates into clean slices → 4 flesh and seeds revealed → 5 slices settle into a final composition |
| Camera | Locked-off or one slow, continuous push-in; no cuts, no whip moves; 100 mm macro look |
| Light | Restrained white key from above-left, soft rim; pure black background (no gradient banding) |
| Format | 16:9, 1080p or 4K, 24–60 fps, 6–10 s, MP4 (H.264/H.265), MOV (ProRes) or WebM |
| Framing | Subject centred in the middle 60 % (phones crop to 60 % of the width) |

To swap it in: save it as `production/source/origin-nature.mp4` and run `npm run origin:film`
(`video_to_sequence.py`: FFmpeg samples up to 180 frames at 1600 px → `encode_sequences.py`
writes the desktop/mobile WebP sets and the manifest entry). The page detects the sequence and
switches to the film layout (600vh, scene index). Options: `--start/--end` (seconds) to trim,
`--max` frame count, `--width`. No code change is needed.

## 5. Chapter transitions (round 4)

Implemented in code (`src/hooks/transitions.ts`), no rendered assets: over the last viewport of a
chapter the next one covers it while the outgoing stage is held still and treated (scale, dim,
tilt, rounded card); each pair has its own entrance (inset card, diagonal curtain, shadowed edge,
circular aperture, pull-back card, stacked card, parallax fade). Scrubbed, reversible, transforms
and opacity only.
