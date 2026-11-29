"""
Encode the Blender renders (production/renders) into web assets (public/assets/cgi).

    python -I production/scripts/encode_sequences.py

  * scroll-scrubbed sequences -> public/assets/cgi/<seq>/{d,m}/####.webp
      d = desktop (as rendered, 1440 px wide), m = mobile (720 px wide)
  * ingredient turntables     -> public/assets/cgi/sprites/<name>.webp (6 x 4 sheet, alpha)
  * bubble sprite             -> public/assets/cgi/sprites/bubble.webp
  * manifest                  -> public/assets/cgi/manifest.json (which frames exist, sizes)

Renders are progressive (even frames first, odd frames later), so the manifest lists the frame
numbers that exist; the player interpolates between whatever is available. Re-run after each
render pass. Truncated PNGs (an interrupted render) are skipped.
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
RENDERS = os.path.join(ROOT, "production", "renders")
OUT = os.path.join(ROOT, "public", "assets", "cgi")

SEQUENCES = {  # name: total frames in the timeline (None = as many as were extracted)
    "evolution": 150,
    "moment": 150,
}
MOBILE_W = 720
SPRITES = ["apple", "apple-half", "amber", "strawberry", "orange", "blueberry", "tablet"]
CELL = 256
COLS, ROWS = 6, 4


def load(path):
    try:
        im = Image.open(path)
        im.load()
        return im
    except Exception as e:  # truncated / still being written
        print(f"  skip {os.path.basename(path)}: {e}")
        return None


def save_webp(im, path, q, alpha=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not alpha:
        im = im.convert("RGB")
    im.save(path, "WEBP", quality=q, method=5)


def newer(src, dst):
    return not os.path.exists(dst) or os.path.getmtime(src) > os.path.getmtime(dst)


def sequences(manifest):
    for name, total in SEQUENCES.items():
        src = os.path.join(RENDERS, name)
        if not os.path.isdir(src):
            continue
        if total is None:
            total = len([f for f in os.listdir(src) if f.endswith(".png")])
        frames = []
        size = None
        for f in range(total):
            p = os.path.join(src, f"{f:04d}.png")
            if not os.path.exists(p):
                continue
            d = os.path.join(OUT, name, "d", f"{f:04d}.webp")
            m = os.path.join(OUT, name, "m", f"{f:04d}.webp")
            if newer(p, d) or newer(p, m):
                im = load(p)
                if im is None:
                    continue
                save_webp(im, d, 80)
                h = round(im.height * MOBILE_W / im.width)
                save_webp(im.resize((MOBILE_W, h), Image.LANCZOS), m, 74)
            if size is None:
                with Image.open(d) as di:
                    size = di.size
            frames.append(f)
        if frames:
            manifest["sequences"][name] = {"total": total, "frames": frames, "width": size[0], "height": size[1],
                                           "mobileWidth": MOBILE_W}
            print(f"{name}: {len(frames)}/{total} frames")


def sprites(manifest):
    src = os.path.join(RENDERS, "sprites")
    if not os.path.isdir(src):
        return
    done = []
    for name in SPRITES:
        d = os.path.join(src, name)
        paths = [os.path.join(d, f"{f:04d}.png") for f in range(COLS * ROWS)]
        if not all(os.path.exists(p) for p in paths):
            continue
        sheet = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
        ok = True
        for i, p in enumerate(paths):
            im = load(p)
            if im is None:
                ok = False
                break
            sheet.paste(im.convert("RGBA").resize((CELL, CELL), Image.LANCZOS), ((i % COLS) * CELL, (i // COLS) * CELL))
        if ok:
            save_webp(sheet, os.path.join(OUT, "sprites", f"{name}.webp"), 84, alpha=True)
            done.append(name)
    b = os.path.join(src, "bubble", "0000.png")
    if os.path.exists(b):
        im = load(b)
        if im is not None:
            save_webp(im.resize((128, 128), Image.LANCZOS), os.path.join(OUT, "sprites", "bubble.webp"), 88)
            done.append("bubble")
    manifest["sprites"] = {"names": done, "cell": CELL, "cols": COLS, "rows": ROWS}
    print("sprites:", done)


# Ingredients capsule visuals. (The Fruit Flavours visual is cut from the packaging artwork by
# build_fruit_crops.py; the CGI fruit plate, plates/fruit.png, is no longer shipped.)
PLATES = {"acv": "plates/acv.png", "effervescent": "plates-eff/0084.png"}


def plates():
    for name, rel in PLATES.items():
        src = os.path.join(RENDERS, rel)
        if not os.path.exists(src):
            continue
        im = load(src)
        if im is None:
            continue
        for tag, w, q in (("d", 720, 84), ("m", 480, 80)):
            h = round(im.height * w / im.width)
            save_webp(im.resize((w, h), Image.LANCZOS), os.path.join(OUT, "plates", f"{name}-{tag}.webp"), q)
        print("plate:", name)


def main():
    manifest = {"sequences": {}}
    sequences(manifest)
    if "--sprites" in sys.argv:  # turntable sheets (used by the v1 Ingredients stage only)
        sprites(manifest)
    plates()
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, separators=(",", ":"))
    total = 0
    for dp, _, fs in os.walk(OUT):
        total += sum(os.path.getsize(os.path.join(dp, f)) for f in fs)
    print(f"public/assets/cgi: {total / 1e6:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
