"""
Green Apple effervescent-tablet surface for the real-time Benefits stage (chapter 03).

    python -I production/scripts/build_tablet_surface.py [out_dir]

A port of the tablet shader used for the approved Cycles films (production/blender/fizlib.py,
tablet_shader: speck "#86ad35") to tileable textures, so the real-time tablet matches the tablet
in the Evolution and Moment films:
  * base   - pressed-powder tone, noise ramped between #d6cfbb and #e8e3d4
  * specks - sparse green-apple flecks (#86ad35) + fine tan crystals (#d6c9a3, mixed at 50 %)
  * relief - fine grain, shallow pits and slightly raised flecks (height map for bump mapping)
One tile = one object unit (the tablet face is ~0.9 units across), seamless in both directions.

Outputs: tablet-green-apple.webp (sRGB colour, 1024 px) and tablet-green-apple-height.webp
(linear, 512 px).
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "public", "assets", "textures")
N = 1024                     # texels per tile (= per object unit)
SCALE = 1.0                  # the Moment film's macro (Evolution uses 0.55)
rng = np.random.default_rng(1086)


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def periodic_noise(cells, octaves=1, rough=0.5):
    """Seamless band-limited noise in [0, 1]: white noise low-passed in the frequency domain
    (fBm when octaves > 1). `cells` = features per tile, like Blender's noise Scale."""
    fy = np.fft.fftfreq(N)[:, None] * N
    fx = np.fft.rfftfreq(N)[None, :] * N
    f = np.sqrt(fx * fx + fy * fy)
    total = np.zeros((N, N), np.float64)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        c = cells * 2 ** o
        spec = np.fft.rfft2(rng.standard_normal((N, N))) * np.exp(-(f / c) ** 2)
        n = np.fft.irfft2(spec, s=(N, N))
        total += amp * n / (n.std() + 1e-9)
        norm += amp
        amp *= rough
    total /= norm
    # Blender's fBm 'Fac' stays close to 0.5 (std ~0.07): the ramp below gives a subtle tone shift
    return np.clip(0.5 + 0.07 * total, 0.0, 1.0)


def flecks(density, r_max):
    """Discs where a plane slices randomly placed spheres (radius r_max, object units): what a
    3D Voronoi 'distance < t' fleck pattern looks like on a flat face. Wraps at the tile edge."""
    count = int(density)
    mask = np.zeros((N, N), np.float32)
    yy, xx = np.mgrid[-12:13, -12:13]
    for _ in range(count):
        cx, cy = rng.random(2) * N
        d = rng.random() * r_max
        r = np.sqrt(max(r_max * r_max - d * d, 0.0)) * N
        if r < 0.35:
            continue
        ix, iy = int(cx), int(cy)
        k = int(np.ceil(r + 1.5))
        sub_y, sub_x = yy[12 - k:13 + k, 12 - k:13 + k], xx[12 - k:13 + k, 12 - k:13 + k]
        dist = np.sqrt((sub_x + ix - cx) ** 2 + (sub_y + iy - cy) ** 2)
        cov = np.clip(r + 0.5 - dist, 0.0, 1.0)  # anti-aliased disc
        rows = (sub_y + iy) % N
        cols = (sub_x + ix) % N
        mask[rows, cols] = np.maximum(mask[rows, cols], cov)
    return mask


def main():
    os.makedirs(OUT, exist_ok=True)
    # base tone: Blender noise (scale 6, detail 5) through the ramp 0.3 -> 0.7
    tone = periodic_noise(6.0 * SCALE, octaves=4, rough=0.5)
    t = np.clip((tone - 0.3) / 0.4, 0.0, 1.0)[..., None]
    a, b = to_linear(hex_rgb("#d6cfbb")), to_linear(hex_rgb("#e8e3d4"))
    col = a * (1 - t) + b * t
    # flecks: Voronoi scale 24 (< 0.16) and 90 (< 0.09), per object unit, times SCALE
    s1, s2 = 24.0 * SCALE, 90.0 * SCALE
    speck1 = flecks(s1 * s1 * 0.32, 0.16 / s1)
    speck2 = flecks(s2 * s2 * 0.18, 0.09 / s2)
    green, tan = to_linear(hex_rgb("#86ad35")), to_linear(hex_rgb("#d6c9a3"))
    m1 = (speck1 * 0.95)[..., None]
    col = col * (1 - m1) + green * m1
    m2 = (speck2 * 0.5)[..., None]
    col = col * (1 - m2) + tan * m2
    rgb = (to_srgb(col) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(rgb, "RGB").save(os.path.join(OUT, "tablet-green-apple.webp"), quality=90, method=6)

    # relief: fine grain + shallow pits + raised flecks (Blender: grain 420, pits, +0.2 * speck1)
    grain = periodic_noise(min(420.0 * SCALE, N / 2.2), octaves=2, rough=0.6)
    pits = 1.0 - flecks(140, 0.006)
    h = grain + 0.35 * (pits - 1.0) + 0.2 * speck1
    h = (h - h.min()) / (h.max() - h.min())
    # half resolution is plenty for a bump map (the tablet is never > ~450 px on screen) and keeps
    # the file small: fine grain compresses poorly
    hm = Image.fromarray((h * 255 + 0.5).astype(np.uint8), "L").resize((N // 2, N // 2), Image.LANCZOS)
    hm.save(os.path.join(OUT, "tablet-green-apple-height.webp"), quality=82, method=6)
    print("tablet surface ->", OUT, f"({int(s1 * s1 * 0.32)} green flecks, {int(s2 * s2 * 0.18)} crystals per unit)")


if __name__ == "__main__":
    main()
