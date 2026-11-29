"""Make source-faithful cylindrical textures from the supplied FIZ angle sheets.

The photographed front, left and back panels are inverse-projected onto the label. All printed
art is sampled from the sheets. Narrow joins sit outside the protected front/back print.
The unphotographed right side uses the supplied side artwork in the intervening arc. A small
area hidden behind the front tablets uses adjacent packaging art. True coverage of these areas
requires the original flat dieline. The output is never used to generate new packaging copy.

Usage: python -I build_labels.py <360 directory> <texture directory> <preview directory>
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from label_common import detect_views

SHEETS = {  # flavour slug -> multi-angle sheet (verified visually against the artwork)
    "apple": "fiz-1.png", "green-apple": "fiz-7.png", "lemon-ginger": "fiz-2.png",
    "orange": "fiz-5.png", "strawberry": "fiz-10.png", "blueberry": "fiz-6.png",
    "mixed-berry": "fiz-9.png", "pineapple": "fiz-4.png", "watermelon": "fiz-8.png",
    "grape": "fiz-3.png",
}
WP, HP = 2048, 2048
PHI = (np.arange(WP) + 0.5) / WP * 360.0 - 180.0


def col(phi):  # angle -> panorama column
    return int(round((phi + 180.0) / 360.0 * WP))


def wrap(a):
    return (a + 180.0) % 360.0 - 180.0


def sample_view(im, view, psi, top, bottom, amax):
    """Unwrap one supplied view into panorama space."""
    alpha = wrap(PHI - psi)
    a = np.clip(alpha, -amax, amax)
    xs = (view["cx"] + view["R"] * np.sin(np.deg2rad(a))).astype(np.float32)
    ys = np.linspace(top, bottom, HP, dtype=np.float32)
    mapx = np.tile(xs, (HP, 1)); mapy = np.repeat(ys[:, None], WP, 1)
    out = cv2.remap(im, mapx, mapy, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    return out.astype(np.float32)


def seam_mask(A, B, c0, c1, new_on_right):
    """Minimum-error vertical cut between composite A and new layer B in columns [c0, c1).
    Returns a full-width float mask: 1 where B should be used."""
    err = pix_err(A[:, c0:c1], B[:, c0:c1])
    w = err.shape[1]
    edge = np.minimum(np.arange(w), w - 1 - np.arange(w)).astype(np.float32)
    err = err + (edge < 6) * err.max()
    path = dp_path(err)
    m = np.zeros(A.shape[:2], np.float32)
    xs = np.arange(A.shape[1])[None, :]
    cut = (c0 + path)[:, None]
    m[:] = (xs >= cut) if new_on_right else (xs < cut)
    return m


def dp_path(err):
    """Minimum-cost top-to-bottom path through err (h x w), steps of -1/0/+1 column per row."""
    h, w = err.shape
    cost = err.astype(np.float64).copy(); back = np.zeros((h, w), np.int32)
    for y in range(1, h):
        prev = cost[y - 1]
        cand = np.stack([np.r_[np.inf, prev[:-1]], prev, np.r_[prev[1:], np.inf]])
        k = np.argmin(cand, 0)
        cost[y] += cand[k, np.arange(w)]
        back[y] = np.arange(w) + k - 1
    path = np.zeros(h, np.int32); path[-1] = int(np.argmin(cost[-1]))
    for y in range(h - 1, 0, -1):
        path[y - 1] = back[y, path[y]]
    return path


def pix_err(A, B):
    return ((cv2.GaussianBlur(A, (0, 0), 2) - cv2.GaussianBlur(B, (0, 0), 2)) ** 2).sum(2)


def blend(composite, layer, matte):
    alpha = cv2.GaussianBlur(matte, (0, 0), 1.6)[..., None]
    return composite * (1 - alpha) + layer * alpha


def build(sheet_path):
    im = cv2.imread(sheet_path)
    if im is None:
        raise FileNotFoundError(sheet_path)
    views, top, bottom = detect_views(im)
    front = sample_view(im, views["front"], 0, top, bottom, 78)
    left = sample_view(im, views["side"], -90, top, bottom, 76)
    back = sample_view(im, views["back"], 180, top, bottom, 78)

    # Only replace the lower corner actually covered by tablets in the front photograph.
    x = np.sin(np.radians(PHI))
    tablet_edge = np.interp(x, [0.24, 0.29, 0.62, 0.82, 0.98], [1.015, 0.983, 0.974, 0.956, 0.924])
    v = np.linspace(0, 1, HP)[:, None]
    tablet_area = ((x > 0.24) & (PHI > 0) & (PHI < 78) & (v > tablet_edge)).astype(np.float32)
    front = blend(front, np.roll(left, col(126) - col(0), axis=1), tablet_area)

    # The left-view rim that meets front goes toward front on the inferred right side as well.
    composite = np.where((PHI < 0)[None, :, None], left, left[:, ::-1])
    theta = PHI[None, :]
    back_matte = np.broadcast_to((np.abs(theta) >= 117).astype(np.float32), (HP, WP)).copy()
    back_matte = np.maximum(back_matte, seam_mask(composite, back, col(-117), col(-106), False) * (theta < -100))
    back_matte = np.maximum(back_matte, seam_mask(composite, back, col(106), col(117), True) * (theta > 100))
    composite = blend(composite, back, back_matte)

    front_matte = np.broadcast_to((np.abs(theta) <= 63).astype(np.float32), (HP, WP)).copy()
    front_matte = np.maximum(front_matte, seam_mask(composite, front, col(-75), col(-63), True) * (theta < -60))
    front_matte = np.maximum(front_matte, seam_mask(composite, front, col(63), col(75), False) * (theta > 60))
    composite = blend(composite, front, front_matte)
    return np.clip(np.rint(composite), 0, 255).astype(np.uint8), dict(top=top, bottom=bottom, views=views)


def main():
    src, out_tex, out_prev = [a for a in sys.argv[1:] if not a.startswith('--')][:3]
    os.makedirs(out_tex, exist_ok=True); os.makedirs(out_prev, exist_ok=True)
    meta = {}
    previews = []
    for slug, fn in SHEETS.items():
        tex, info = build(os.path.join(src, fn))
        cv2.imwrite(os.path.join(out_tex, f"label-{slug}.webp"), tex, [cv2.IMWRITE_WEBP_QUALITY, 94])
        small = cv2.resize(tex, (1024, 1024), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(out_tex, f"label-{slug}-1k.webp"), small, [cv2.IMWRITE_WEBP_QUALITY, 90])
        # hero depth-of-field layers: supporting products are always optically blurred there
        tiny = cv2.resize(tex, (512, 512), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(out_tex, f"label-{slug}-512.webp"), tiny, [cv2.IMWRITE_WEBP_QUALITY, 85])
        v = info["views"]["side"]
        meta[slug] = {"sheet": fn, "labelRows": [info["top"], info["bottom"]],
                      "aspect_circumference_over_height": round(np.pi * 2 * v["R"] / (info["bottom"] - info["top"]), 4)}
        p = cv2.resize(tex, (720, 720), interpolation=cv2.INTER_AREA)
        cv2.putText(p, slug, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 2)
        previews.append(p)
        print("built", slug, meta[slug])
    json.dump(meta, open(os.path.join(out_prev, "labels.json"), "w"), indent=1)
    grid = np.vstack([np.hstack(previews[i:i + 5]) for i in (0, 5)])
    cv2.imwrite(os.path.join(out_prev, "labels_preview.jpg"), grid, [cv2.IMWRITE_JPEG_QUALITY, 85])


if __name__ == "__main__":
    main()
