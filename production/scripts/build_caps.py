"""
Cap-top print for the 3D tube: crops the printed disc from the TOP VIEW of each supplied
multi-angle sheet (FIZ wordmark, "Apple Cider Vinegar Tablets", fruit, flavour band) and writes
a circular texture per flavour.

    python -I production/scripts/build_caps.py ../FIZ/360 public/assets/textures production/out

The disc is found with a Hough circle search inside the top-view area (right quarter of the
sheet); the crop is masked to a circle while preserving the source print colours. Text faces the front of the tube.
"""
import os
import sys

import cv2
import numpy as np

SHEET = {'apple': 1, 'green-apple': 7, 'lemon-ginger': 2, 'orange': 5, 'strawberry': 10, 'blueberry': 6,
         'mixed-berry': 9, 'pineapple': 4, 'watermelon': 8, 'grape': 3}
SIZE = 512


def find_disc(im):
    """Printed disc in the top-view area: the circle (centre, radius) along which the image is
    most saturated - the thin flavour-coloured rim line printed around the disc."""
    x0, y0 = 1040, 300
    roi = im[y0:680, x0:1400]
    sat = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)[..., 1].astype(np.float32)
    sat = cv2.GaussianBlur(sat, (3, 3), 0.8)
    ang = np.linspace(0, 2 * np.pi, 180, endpoint=False)
    ca, sa = np.cos(ang), np.sin(ang)
    best = (-1, 0, 0, 0)
    for cy in range(160, 206, 2):
        for cx in range(160, 206, 2):
            for r in range(100, 138):
                px = (cx + r * ca).astype(int)
                py = (cy + r * sa).astype(int)
                ok = (px >= 0) & (px < roi.shape[1]) & (py >= 0) & (py < roi.shape[0])
                v = sat[py[ok], px[ok]].mean()
                if v > best[0]:
                    best = (v, cx, cy, r)
    _, cx, cy, r = best
    return cx + x0, cy + y0, r


def main():
    src, out_tex, out_prev = sys.argv[1:4]
    os.makedirs(out_tex, exist_ok=True)
    previews = []
    for fid, n in SHEET.items():
        im = cv2.imread(os.path.join(src, f'fiz-{n}.png'))
        cx, cy, r = find_disc(im)
        r += 2.5  # include the coloured rim line
        x0, y0 = int(round(cx - r)), int(round(cy - r))
        crop = im[y0:y0 + int(2 * r), x0:x0 + int(2 * r)]
        crop = cv2.resize(crop, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)
        yy, xx = np.mgrid[0:SIZE, 0:SIZE]
        d = np.hypot(xx - SIZE / 2 + 0.5, yy - SIZE / 2 + 0.5) / (SIZE / 2)
        alpha = np.clip((1.0 - d) * SIZE / 3, 0, 1)  # ~1.5 px anti-aliased edge
        rgba = np.dstack([crop, (alpha * 255).astype(np.uint8)])
        cv2.imwrite(os.path.join(out_tex, f'cap-{fid}.webp'), rgba, [cv2.IMWRITE_WEBP_QUALITY, 96])
        previews.append(cv2.resize(crop, (160, 160)))
        print(f'cap {fid}: centre ({cx:.0f},{cy:.0f}) r {r:.0f}px')
    cv2.imwrite(os.path.join(out_prev, 'caps_preview.jpg'), np.hstack(previews))


if __name__ == '__main__':
    main()
