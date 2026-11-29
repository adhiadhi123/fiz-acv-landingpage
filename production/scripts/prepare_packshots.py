"""Extract the supplied front-view packshots.

Usage: python -I prepare_packshots.py <FIZ/360> <public/assets/products>
"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prepare_photos import SHEETS


# The sheets share the same studio composition. The outline seeds the matte; only
# the edge is refined. The product and tablets retain the original RGB pixels.
OUTLINE = np.array([
    (237, 41), (279, 42), (308, 45), (334, 50), (347, 57), (352, 67),
    (351, 94), (350, 137), (340, 145), (340, 888), (349, 891), (363, 894),
    (386, 907), (406, 925), (419, 942), (423, 950), (415, 965), (406, 975),
    (391, 975), (366, 964), (357, 971), (333, 976), (287, 976), (263, 971),
    (262, 963), (186, 963), (151, 959), (136, 950), (136, 144), (125, 139),
    (125, 69), (128, 59), (141, 51), (166, 46), (202, 43),
], dtype=np.int32)
CROP_LEFT, CROP_TOP = 50, 30
WIDTH, HEIGHT = 376, 952


def packshot(path, base_shift):
    image = cv2.imread(str(path))
    if image is None:
        raise FileNotFoundError(path)
    if image.shape[:2] != (1086, 1448):
        raise ValueError(f"Unexpected sheet size for {path}: {image.shape[:2]}")

    top = CROP_TOP + base_shift
    rgb = image[top:top + HEIGHT, CROP_LEFT:CROP_LEFT + WIDTH]
    outline = OUTLINE.copy()
    outline[:, 1] += (outline[:, 1] > 800) * base_shift
    outline -= (CROP_LEFT, top)
    silhouette = np.zeros((HEIGHT, WIDTH), dtype=np.uint8)
    cv2.fillPoly(silhouette, [outline], 1)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    mask = np.full(silhouette.shape, cv2.GC_BGD, dtype=np.uint8)
    mask[cv2.dilate(silhouette, kernel) > 0] = cv2.GC_PR_BGD
    mask[silhouette > 0] = cv2.GC_PR_FGD
    mask[cv2.erode(silhouette, kernel) > 0] = cv2.GC_FGD
    cv2.grabCut(rgb, mask, None, None, None, 4, cv2.GC_INIT_WITH_MASK)

    foreground = (mask & 1).astype(np.float32)
    alpha = np.rint(cv2.GaussianBlur(foreground, (3, 3), 0.5) * 255).astype(np.uint8)
    pack = np.dstack((rgb, alpha))
    pack[alpha == 0, :3] = 0
    return pack

def main():
    source, target = map(Path, sys.argv[1:])
    for slug, filename in SHEETS.items():
        shift = 6 if slug == "apple" else 0
        image = packshot(source / filename, base_shift=shift)
        output = target / f"pack-{slug}.webp"
        if not cv2.imwrite(str(output), image, [cv2.IMWRITE_WEBP_QUALITY, 101]):
            raise OSError(f"Could not write {output}")


if __name__ == "__main__":
    main()

