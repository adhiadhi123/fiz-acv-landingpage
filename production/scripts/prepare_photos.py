"""
Photographic asset preparation (OpenCV — stands in for the Photoshop pass, which needs a GUI).

Outputs
  public/assets/products/<slug>.webp, <slug>-sm.webp   original studio photographs, web-optimised
  public/assets/storyboards/<slug>-sheet.webp          multi-angle sheets, web-optimised
  public/assets/fruits/<slug>-bokeh.webp               out-of-focus fruit from the photo background,
                                                       segmented with GrabCut + soft alpha edges
  public/assets/environment/leaves-<n>.webp            foliage cut from the photo backgrounds
  public/assets/environment/light-<slug>.webp          sun-ray backgrounds (for the origin story)

Usage: python -I prepare_photos.py <FIZ asset dir> <project public/assets dir> <preview dir>
"""
import sys, os, cv2, numpy as np

PHOTOS = {"apple": "fiz-1.png", "green-apple": "fiz-2.png", "lemon-ginger": "fiz-3.png",
          "orange": "fiz-4.png", "strawberry": "fiz-8.png", "blueberry": "fiz-5.png",
          "mixed-berry": "fiz-6.png", "pineapple": "fiz-9.png", "watermelon": "fiz-10.png",
          "grape": "fiz-7.png"}
SHEETS = {"apple": "fiz-1.png", "green-apple": "fiz-7.png", "lemon-ginger": "fiz-2.png",
          "orange": "fiz-5.png", "strawberry": "fiz-10.png", "blueberry": "fiz-6.png",
          "mixed-berry": "fiz-9.png", "pineapple": "fiz-4.png", "watermelon": "fiz-8.png",
          "grape": "fiz-3.png"}
TABLE_Y = 1200  # studio table line in the 1024x1536 photographs


def save_rgba_webp(path, bgr, alpha, q=86):
    rgba = np.dstack([bgr, alpha])
    cv2.imwrite(path, rgba, [cv2.IMWRITE_WEBP_QUALITY, q])


def background_model(im):
    """Studio backdrop colour statistics from the clean right-hand area."""
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    ref = lab[350:1000, 760:1000].reshape(-1, 3)
    return lab, np.median(ref, 0), ref.std(0)


def segment(im, rect, fg_hint):
    """GrabCut seeded with a colour-distance hint; returns float alpha in [0,1]."""
    x0, y0, x1, y1 = rect
    mask = np.full(im.shape[:2], cv2.GC_BGD, np.uint8)
    mask[y0:y1, x0:x1] = cv2.GC_PR_BGD
    mask[y0:y1, x0:x1][fg_hint[y0:y1, x0:x1] > 0.5] = cv2.GC_PR_FGD
    mask[y0:y1, x0:x1][fg_hint[y0:y1, x0:x1] > 0.85] = cv2.GC_FGD
    bgd, fgd = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(im, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    m = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    # keep largest components, fill holes, soft edge (the source is already out of focus)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        keep = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 0.08 * st[1:, cv2.CC_STAT_AREA].max()]
        m = np.isin(lbl, keep).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5)
    return np.clip((a - 0.15) / 0.7, 0, 1)


def fruit_hint(im, lab, bg_lab):
    d = np.hypot(lab[..., 1] - bg_lab[1], lab[..., 2] - bg_lab[2])
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32)
    h = np.clip((d - 12) / 25, 0, 1) * np.clip((hsv[..., 1] - 70) / 80, 0, 1)
    # dark blue / violet fruit (blueberries) is low-saturation in HSV but sits far down the Lab b* axis
    blue = np.clip((bg_lab[2] - lab[..., 2] - 6) / 14, 0, 1)
    return cv2.GaussianBlur(np.maximum(h, blue), (0, 0), 3)


def edge_fades(alpha, left=True, bottom=True):
    h, w = alpha.shape
    if left:
        alpha = alpha * np.clip(np.arange(w) / (0.18 * w), 0, 1)[None, :]
    if bottom:
        alpha = alpha * np.clip((h - 1 - np.arange(h)) / (0.16 * h), 0, 1)[:, None]
    return alpha


def crop_to_alpha(bgr, alpha, pad=8):
    ys, xs = np.where(alpha > 0.02)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, alpha.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, alpha.shape[1])
    return bgr[y0:y1, x0:x1], alpha[y0:y1, x0:x1]


def main():
    src, dst, prev = sys.argv[1:4]
    for sub in ("products", "storyboards", "fruits", "environment"):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)
    tiles = []
    for slug, fn in PHOTOS.items():
        im = cv2.imread(os.path.join(src, fn))
        cv2.imwrite(os.path.join(dst, "products", f"{slug}.webp"), im, [cv2.IMWRITE_WEBP_QUALITY, 84])
        cv2.imwrite(os.path.join(dst, "products", f"{slug}-sm.webp"),
                    cv2.resize(im, (512, 768), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80])
        sh = cv2.imread(os.path.join(src, "360", SHEETS[slug]))
        cv2.imwrite(os.path.join(dst, "storyboards", f"{slug}-sheet.webp"), sh, [cv2.IMWRITE_WEBP_QUALITY, 80])

        # --- out-of-focus fruit on the left of the set (above the table line)
        lab, bg, _ = background_model(im)
        hint = fruit_hint(im, lab, bg)
        hint[:, 380:] = 0; hint[TABLE_Y:, :] = 0; hint[:420, :] = 0
        a = segment(im, (0, 420, 380, TABLE_Y), hint)
        a[TABLE_Y:, :] = 0
        a = a[:TABLE_Y + 1, :]
        rgb = im[:TABLE_Y + 1, :]
        c, ca = crop_to_alpha(rgb, a)
        ca = edge_fades(ca)
        save_rgba_webp(os.path.join(dst, "fruits", f"{slug}-bokeh.webp"), c, (ca * 255).astype(np.uint8))
        prv = np.full((c.shape[0], c.shape[1], 3), 24, np.uint8)
        prv = (c * ca[..., None] + prv * (1 - ca[..., None])).astype(np.uint8)
        tiles.append(cv2.resize(prv, (220, int(220 * c.shape[0] / c.shape[1]))))

        # --- sun-ray backdrop crops (right-hand side, product-free)
        if slug in ("apple", "green-apple", "orange"):
            bgcrop = im[0:1180, 660:1024]
            cv2.imwrite(os.path.join(dst, "environment", f"light-{slug}.webp"), bgcrop, [cv2.IMWRITE_WEBP_QUALITY, 82])

    # --- foliage: leaves in the top-left corner of the set (green on olive -> use lightness + hue)
    for k, slug in enumerate(("green-apple", "apple", "orange")):
        im = cv2.imread(os.path.join(src, PHOTOS[slug]))
        reg = im[0:420, 0:460]
        hsv = cv2.cvtColor(reg, cv2.COLOR_BGR2HSV).astype(np.float32)
        lab, bg, _ = background_model(im)
        lab = lab[0:420, 0:460]
        hue_ok = np.clip(1 - np.abs(hsv[..., 0] - 45) / 22, 0, 1)
        sat_ok = np.clip((hsv[..., 1] - 90) / 70, 0, 1)
        diff = np.clip((np.hypot(lab[..., 1] - bg[1], lab[..., 2] - bg[2]) - 10) / 20, 0, 1)
        h = cv2.GaussianBlur(hue_ok * sat_ok * diff, (0, 0), 2)
        a = segment(reg, (0, 0, 460, 420), h)
        a = a * np.clip((420 - np.arange(420)) / 60, 0, 1)[:, None]
        save_rgba_webp(os.path.join(dst, "environment", f"leaves-{k + 1}.webp"), reg, (a * 255).astype(np.uint8))
        prv = (reg * a[..., None] + 24 * (1 - a[..., None])).astype(np.uint8)
        tiles.append(cv2.resize(prv, (220, int(220 * 420 / 460))))

    hmax = max(t.shape[0] for t in tiles)
    tiles = [np.vstack([t, np.full((hmax - t.shape[0], t.shape[1], 3), 24, np.uint8)]) for t in tiles]
    tiles += [np.full_like(tiles[0], 24)] * (14 - len(tiles))
    sheet = np.vstack([np.hstack(tiles[i:i + 7]) for i in (0, 7)])
    cv2.imwrite(os.path.join(prev, "cutouts_preview.jpg"), sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])


if __name__ == "__main__":
    main()
