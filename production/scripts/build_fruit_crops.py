"""
Fruit Flavours visuals for the Ingredients chapter, cut from the supplied packaging artwork.

    python -I production/scripts/build_fruit_crops.py

The "Fruit Flavours" step shows the fruit illustration of three flavours (orchard apple ->
berries -> tropical, as the approved copy reads). Rather than generating new fruit, the crops
come from the reconstructed label wraps (public/assets/textures/label-<id>.webp, built from the
supplied multi-angle sheets by build_labels.py), so the imagery is the brand's own artwork.
Output: public/assets/ingredients/fruit-<id>-{d,m}.webp (portrait, capsule window aspect 0.72).
"""
import os
import sys

from PIL import Image, ImageEnhance

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SRC = os.path.join(ROOT, "public", "assets", "textures")
OUT = os.path.join(ROOT, "public", "assets", "ingredients")

# flavour id -> horizontal centre of the crop on the wrap (u, 0.5 = front centre)
CROPS = {"green-apple": 0.47, "mixed-berry": 0.5, "pineapple": 0.44}
V0, V1 = 0.705, 0.995  # the fruit band at the foot of the label
ASPECT = 0.72


def main():
    os.makedirs(OUT, exist_ok=True)
    for fid, u in CROPS.items():
        im = Image.open(os.path.join(SRC, f"label-{fid}.webp")).convert("RGB")
        W, H = im.size
        h = (V1 - V0) * H
        w = h * ASPECT
        x0 = u * W - w / 2
        crop = im.crop((round(x0), round(V0 * H), round(x0 + w), round(V1 * H)))
        crop = ImageEnhance.Contrast(crop).enhance(1.04)
        for tag, width in (("d", 640), ("m", 420)):
            out = crop.resize((width, round(width / ASPECT)), Image.LANCZOS)
            path = os.path.join(OUT, f"fruit-{fid}-{tag}.webp")
            out.save(path, "WEBP", quality=86, method=6)
            print(path, out.size, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    sys.exit(main())
