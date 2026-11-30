"""Create the square FIZ marketing gallery from original package cutouts and photo plates.

Usage: python -I production/scripts/prepare_shop_gallery.py <FIZ/360> [flavour ...]
"""

import sys
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prepare_photos import PHOTOS, SHEETS

ROOT = Path(__file__).resolve().parents[2]
SIZE = 2048
WEB_SIZE = 1200
THUMB_SIZE = 180
RESAMPLE = Image.Resampling.LANCZOS
TABLET_BOUNDS = (545, 1190, 870, 1430)
TABLET_OUTLINE = np.array([
    (31, 168), (40, 158), (64, 146), (107, 138), (145, 140), (141, 130),
    (133, 120), (157, 80), (171, 80), (200, 94), (230, 115), (261, 142),
    (283, 166), (291, 179), (283, 199), (269, 215), (249, 212), (228, 202),
    (201, 185), (197, 205), (177, 213), (139, 219), (70, 219), (44, 215),
    (31, 209),
], dtype=np.int32)


def open_image(path, mode="RGB"):
    with Image.open(path) as image:
        return image.convert(mode)


def tight_crop(image):
    bounds = image.getchannel("A").point(lambda value: 255 if value >= 17 else 0).getbbox()
    if bounds is None:
        raise ValueError("Image did not contain a foreground.")
    return image.crop(bounds), bounds


def silhouette_cutout(crop, outline, feather_width):
    rgb = np.asarray(crop)
    silhouette = np.zeros(rgb.shape[:2], dtype=np.uint8)
    cv2.fillPoly(silhouette, [outline], 1)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (feather_width, feather_width))
    mask = np.full(silhouette.shape, cv2.GC_BGD, dtype=np.uint8)
    mask[cv2.dilate(silhouette, kernel) > 0] = cv2.GC_PR_BGD
    mask[silhouette > 0] = cv2.GC_PR_FGD
    mask[cv2.erode(silhouette, kernel) > 0] = cv2.GC_FGD
    cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None, None, None, 5, cv2.GC_INIT_WITH_MASK)
    alpha = cv2.GaussianBlur((mask & 1) * 255, (3, 3), 0.55)
    image = crop.convert("RGBA")
    image.putalpha(Image.fromarray(alpha))
    return tight_crop(image)[0]


def tablet_cutout(source, assets, slug):
    print_source = source.parent / PHOTOS[slug]
    photo = open_image(print_source if print_source.is_file() else assets / "products" / f"{slug}.webp")
    if photo.size != (1024, 1536):
        raise ValueError(f"Unexpected studio photo dimensions for {slug}: {photo.size}")
    return silhouette_cutout(photo.crop(TABLET_BOUNDS), TABLET_OUTLINE, 21)


def front_cutout(assets, slug):
    front, bounds = tight_crop(open_image(assets / "products" / f"pack-{slug}.webp", "RGBA"))
    # x=238 is the tube axis on the supplied reference. The cutout starts at x=50.
    return front, (238 - 50 - bounds[0]) / front.width


def fruit_cutout(path):
    photo = open_image(path)
    rgb = np.asarray(photo)
    mask = (rgb.max(axis=2) >= 15).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    largest = max(cv2.contourArea(contour) for contour in contours)
    foreground = np.zeros(mask.shape, dtype=np.uint8)
    cv2.drawContours(foreground, [c for c in contours if cv2.contourArea(c) > largest * 0.008], -1, 255, cv2.FILLED)
    image = photo.convert("RGBA")
    image.putalpha(Image.fromarray(cv2.GaussianBlur(foreground, (5, 5), 0.9)))
    return tight_crop(image)[0]


def scale_to(image, *, width=None, height=None):
    if height is not None:
        width_px, height_px = round(image.width * SIZE * height / image.height), round(SIZE * height)
    else:
        width_px, height_px = round(SIZE * width), round(image.height * SIZE * width / image.width)
    return image.resize((width_px, height_px), RESAMPLE)


def place(canvas, subject, center, floor, optical_center=0.5):
    left = round(center * SIZE - subject.width * optical_center)
    top = round(floor * SIZE - subject.height)
    canvas.alpha_composite(subject, (left, top))


def shadow(canvas, center, floor, stretch, strength=0.65):
    width, height = round(stretch * SIZE), round(0.08 * SIZE)
    y, x = np.mgrid[-1:1:complex(height), -1:1:complex(width)]
    alpha = np.rint(255 * strength * np.exp(-x * x * 4.4 - y * y * 6.5)).astype("uint8")
    layer = Image.new("RGBA", (width, height))
    layer.putalpha(Image.fromarray(alpha))
    canvas.alpha_composite(layer, (round(SIZE * center - width / 2), round(SIZE * floor - height / 2)))


def export(image, target, masters, name):
    rgb = image.convert("RGB")
    rgb.save(masters / f"{name}.webp", "WEBP", quality=96, method=5)
    rgb.resize((WEB_SIZE, WEB_SIZE), RESAMPLE).save(target / f"{name}.webp", "WEBP", quality=91, method=6)
    rgb.resize((THUMB_SIZE, THUMB_SIZE), RESAMPLE).save(target / "thumbs" / f"{name}.webp", "WEBP", quality=83, method=6)


CREAM = (255, 247, 226)
INK = (26, 18, 23)
SOURCE = ROOT / "production/source/shop-gallery/reference"
SLIDES = ("01-hero", "02-lifestyle", "03-highlights", "04-ingredients", "05-how-to-use", "06-features", "07-experience")
TINTS = {
    "apple": (232, 25, 13), "green-apple": (107, 169, 22), "lemon-ginger": (249, 181, 26),
    "orange": (249, 108, 15), "strawberry": (242, 30, 72), "blueberry": (95, 102, 239),
    "mixed-berry": (201, 21, 109), "pineapple": (243, 164, 8),
    "watermelon": (242, 82, 60), "grape": (147, 51, 185),
}
FLAVOUR_CUES = {
    "apple": "Classic and crisp", "green-apple": "Fresh and tangy", "lemon-ginger": "Zesty and warming",
    "orange": "Bright and citrusy", "strawberry": "Sweet and vibrant", "blueberry": "Smooth and fruity",
    "mixed-berry": "Bold and playful", "pineapple": "Golden and tropical",
    "watermelon": "Light and refreshing", "grape": "Rich and juicy",
}


def mix(a, b, balance):
    return tuple(round(v + (w - v) * balance) for v, w in zip(a, b))


@dataclass
class Palette:
    accent: tuple
    deep: tuple
    shade: tuple
    light: tuple
    glow: tuple


def palette(sheet, slug):
    mark = np.array(sheet.crop((184, 295, 302, 520)), dtype=np.int16)
    chroma = np.ptp(mark, axis=2)
    saturated = mark[chroma > 74]
    if len(saturated) == 0:
        raise ValueError(f"No printed accent pixels sampled for {slug}")
    source_colour = np.median(saturated, axis=0)
    accent = mix(source_colour, TINTS[slug], 0.64)
    return Palette(accent, mix(accent, INK, 0.68), mix(accent, INK, 0.24),
                   mix(accent, CREAM, 0.84), mix(accent, CREAM, 0.50))


@dataclass
class Artwork:
    palette: Palette
    name: str
    cue: str
    front: Image.Image
    axis: float
    fruit: Image.Image
    tablet: Image.Image


def solid(colour):
    return Image.new("RGBA", (SIZE, SIZE), colour)


def block(canvas, rect, fill, radius=0, outline=None):
    draw = ImageDraw.Draw(canvas)
    if radius:
        draw.rounded_rectangle(rect, radius, fill=fill, outline=outline, width=3)
    else:
        draw.rectangle(rect, fill=fill, outline=outline, width=3)


@lru_cache(maxsize=48)
def font(kind, size):
    config = {
        "hero": ("archivo-latin-wdth-italic.woff2", [900, 70]),
        "display": ("libre-franklin-latin-wght-italic.woff2", [900]),
        "body": ("geist-latin-wght-normal.woff2", [590]),
        "label": ("geist-mono-latin-wght-normal.woff2", [650]),
    }
    file, axes = config[kind]
    face = ImageFont.truetype(str(ROOT / "public/fonts" / file), size)
    face.set_variation_by_axes(axes)
    return face


def text(canvas, x, y, lines, size, colour, width, *, kind="display", lead=1.05, align="left"):
    if isinstance(lines, str):
        lines = [lines]
    face = font(kind, size)
    boxes = [face.getbbox(line, anchor="lt") for line in lines]
    widest = max(right - left for left, _, right, _ in boxes)
    if widest > width:
        size = max(1, int(size * width / widest) - 1)
        face = font(kind, size)
        boxes = [face.getbbox(line, anchor="lt") for line in lines]
    draw = ImageDraw.Draw(canvas)
    for line, (left, top, right, _) in zip(lines, boxes):
        gap = width - (right - left)
        start = x + gap * {"left": 0, "center": .5, "right": 1}[align]
        draw.text((round(start - left), y - top), line, font=face, fill=colour, anchor="lt")
        y += round(size * lead)
    return y


def brand_kicker(canvas, x, y, art, colour=CREAM, width=900, align="left"):
    return text(canvas, x, y, f"FIZ / {art.name.upper()}", 59, colour, width, kind="label", align=align)


def fit(image, size, position=(0.5, 0.5)):
    return ImageOps.fit(image.convert("RGB"), size, RESAMPLE, centering=position)


def sheen(canvas, image, position, width):
    layer = image.resize((width, round(width * image.height / image.width)), RESAMPLE).convert("RGB")
    x, y = position
    region = (x, y, x + layer.width, y + layer.height)
    current = canvas.crop(region).convert("RGB")
    layer = ImageChops.screen(current, layer).convert("RGBA")
    canvas.alpha_composite(layer, (x, y))


def object_at(canvas, image, x, bottom, *, width=None, height=None, axis=.5):
    layer = scale_to(image, width=width / SIZE if width else None, height=height / SIZE if height else None)
    place(canvas, layer, x / SIZE, bottom / SIZE, axis)
    return layer


def surface_shadow(canvas, x, bottom, width, strength=.58):
    shadow(canvas, x / SIZE, bottom / SIZE, width / SIZE, strength)


def offset_shadow(canvas, subject, xy, offset=(26, 38), radius=26, strength=.52):
    offset_x, offset_y = offset
    shade = Image.new("RGBA", subject.size)
    shade.putalpha(subject.getchannel("A").point(lambda value: round(value * strength)))
    layer = Image.new("RGBA", canvas.size)
    layer.alpha_composite(shade, (xy[0] + offset_x, xy[1] + offset_y))
    canvas.alpha_composite(layer.filter(ImageFilter.GaussianBlur(radius)))


def field(art, *, spotlight=False):
    p = art.palette
    x = np.linspace(0, 1, SIZE, dtype=np.float32)[None, :]
    y = np.linspace(0, 1, SIZE, dtype=np.float32)[:, None]
    ramp = np.clip(x * .52 + y * .68, 0, 1)[..., None]
    rgb = np.array(p.shade) * (1 - ramp) + np.array(p.accent) * ramp
    if spotlight:
        distance = np.hypot(x - .79, y - .42)
        halo = (np.exp(-((distance / .46) ** 4)) * .39)[..., None]
        disc = np.clip((.349 - distance) / .025, 0, 1)[..., None]
        rgb = rgb * (1 - halo) + np.array(p.glow) * halo
        rgb = rgb * (1 - disc * .91) + np.array(CREAM) * disc * .91
    return Image.fromarray(np.clip(rgb, 0, 255).astype("uint8")).convert("RGBA")


def tint_tabletop(photo, art):
    rgb = np.asarray(fit(photo, (SIZE, SIZE)), dtype=np.float32) / 255
    value = rgb[..., :1] * .22 + rgb[..., 1:2] * .66 + rgb[..., 2:3] * .12
    chroma = rgb.max(axis=2, keepdims=True) - rgb.min(axis=2, keepdims=True)
    neutral = 1 - np.clip((chroma - .035) / .17, 0, 1)
    surface = np.array(art.palette.accent, dtype=np.float32) / 255
    colour = surface * np.clip(value * 1.30 + .21, .12, 1.20)
    colour += np.maximum(0, value - .62) * .75
    white = np.clip((value - .78) / .17, 0, 1)
    weight = neutral * (1 - white * .86) * .97
    return Image.fromarray(np.clip((rgb * (1 - weight) + colour * weight) * 255, 0, 255).astype("uint8")).convert("RGBA")


def hue_text(art):
    red, green, blue = art.palette.accent
    return art.palette.deep if (red * .22 + green * .67 + blue * .11) > 133 else CREAM


def hero(art, photos):
    p = art.palette
    canvas = field(art, spotlight=True)
    raw = photos["trophy"]
    glass = raw.crop((8, 118, raw.width - 8, 1140))
    centre = 1245
    surface_shadow(canvas, centre, 1899, 1320, .55)
    sheen(canvas, glass, (401, 690), 1572)
    pack = scale_to(art.front, height=.753).rotate(-11, Image.Resampling.BICUBIC, expand=True)
    at = (1036, 206)
    offset_shadow(canvas, pack, at, offset=(31, 26), radius=37, strength=.30)
    canvas.alpha_composite(pack, at)
    surface_shadow(canvas, 423, 2014, 874, .61)
    object_at(canvas, ImageOps.mirror(art.fruit), 416, 2058, width=640)
    surface_shadow(canvas, 1554, 2028, 1000, .64)
    object_at(canvas, art.fruit, 1621, 2083, width=821)
    brand_kicker(canvas, 103, 138, art, colour=hue_text(art))
    text(canvas, 96, 424, ["THE NEXT", "GENERATION", "OF ACV FIZZ."], 201, CREAM, 792, kind="hero", lead=.90)
    return canvas


def lifestyle(art, photos):
    p = art.palette
    canvas = tint_tabletop(photos["flatlay"], art)
    pack = scale_to(art.front, height=.443).rotate(13, Image.Resampling.BICUBIC, expand=True)
    at = (847, 1083)
    offset_shadow(canvas, pack, at, offset=(41, 31), radius=28, strength=.52)
    canvas.alpha_composite(pack, at)
    surface_shadow(canvas, 1479, 2070, 696, .50)
    object_at(canvas, art.fruit, 1496, 2040, width=562)
    colour = hue_text(art)
    text(canvas, 636, 132, "WHEN YOU NEED A", 92, colour, 1306, kind="body", align="right")
    block(canvas, (732, 261, 1934, 376), CREAM)
    text(canvas, 765, 284, "REFRESHING BREAK,", 96, p.deep, 1138, kind="body", align="right")
    text(canvas, 669, 409, "MAKE IT FIZ.", 187, colour, 1262, kind="hero", align="right")
    return canvas


def highlights(art, photos):
    p = art.palette
    canvas = field(art)
    sheen(canvas, photos["pour"], (0, 0), 2305)
    rows = ("Apple cider vinegar tablets", "Effervescent tablet format",
            "Fruit-flavoured experience", "A modern daily ritual")
    draw = ImageDraw.Draw(canvas)
    draw.line((141, 249, 141, 858), fill=CREAM, width=6)
    face = font("body", 70)
    for index, label in enumerate(rows):
        top = 187 + index * 202
        offset, _, end, _ = face.getbbox(label, anchor="lt")
        draw.ellipse((123, top + 45, 159, top + 81), fill=CREAM)
        block(canvas, (203, top, 279 + end - offset, top + 126), CREAM, 9)
        text(canvas, 242, top + 31, label, 70, p.deep, 1070, kind="body")
    return canvas


def ingredient_story(art, photos):
    p = art.palette
    canvas = solid(CREAM)
    block(canvas, (0, 511, SIZE, 1023), p.shade)
    block(canvas, (0, 1024, SIZE, 1535), p.light)
    block(canvas, (0, 1536, SIZE, SIZE), p.shade)

    vinegar = photos["vinegar"].convert("RGB")
    vinegar = fit(vinegar, (705, 512), (.5, .42))
    canvas.alpha_composite(vinegar.convert("RGBA"), (0, 0))
    text(canvas, 735, 94, ["APPLE CIDER", "VINEGAR"], 108, p.deep, 1192, lead=.91, align="right")
    text(canvas, 735, 331, "The ingredient at the heart of FIZ.", 64, p.deep, 1192, kind="body", align="right")

    width = min(585, round(451 * art.fruit.width / art.fruit.height))
    surface_shadow(canvas, 1640, 992, 654)
    object_at(canvas, art.fruit, 1638, 992, width=width)
    ink = hue_text(art)
    text(canvas, 111, 606, "FLAVOUR INSPIRATION", 105, ink, 1193, kind="hero")
    text(canvas, 115, 758, [f"{art.name} flavour. {art.cue}.", "Fruit shown as flavour inspiration."], 61,
         ink, 1156, kind="body", lead=1.27)

    surface_shadow(canvas, 369, 1421, 654, .48)
    object_at(canvas, art.tablet, 363, 1445, width=548)
    text(canvas, 731, 1140, ["EFFERVESCENT", "TABLETS"], 109, p.deep, 1195, lead=.93, align="right")
    text(canvas, 731, 1380, "A dissolvable tablet format.", 67, p.deep, 1195, kind="body", align="right")

    pour = photos["pour"].crop((614, 525, 1090, 905))
    sheen(canvas, pour, (1353, 1536), 704)
    text(canvas, 108, 1643, "FROM TABLET TO FIZZ", 109, ink, 1155, kind="hero")
    text(canvas, 113, 1818, "The tablet dissolves in water.", 65, ink, 1160, kind="body")
    return canvas


def preparation(art, photos):
    p = art.palette
    canvas = field(art)
    block(canvas, (686, 0, 1360, SIZE), CREAM)
    block(canvas, (1361, 0, SIZE, SIZE), p.shade)
    fizz = fit(photos["effervescence"], (674, 1590), (.50, .53))
    canvas.alpha_composite(fizz.convert("RGBA"), (686, 0))
    pour = photos["pour"].crop((574, 32, 1254, 1147))
    sheen(canvas, pour, (1361, 0), 905)
    surface_shadow(canvas, 343, 1602, 445, .50)
    object_at(canvas, art.front, 345, 1647, height=1070, axis=art.axis)
    object_at(canvas, art.tablet, 444, 1602, width=323)
    cap_ink = hue_text(art)
    text(canvas, 0, 178, "DROP.", 189, cap_ink, 685, kind="hero", align="center")
    text(canvas, 685, 178, "FIZZ.", 189, p.deep, 676, kind="hero", align="center")
    text(canvas, 1361, 178, "SIP.", 189, cap_ink, 687, kind="hero", align="center")

    curve = []
    for i in range(101):
        t = i / 100
        y = (1 - t)**3 * 1488 + 3 * (1 - t)**2 * t * 1765 + 3 * (1 - t) * t**2 * 1310 + t**3 * 1489
        curve.append((round(t * SIZE), round(y)))
    ImageDraw.Draw(canvas).polygon(curve + [(SIZE, SIZE), (0, SIZE)], fill=p.shade)
    text(canvas, 92, 1658, ["Add the tablet to water", "and let it dissolve."],
         91, cap_ink, 1864, kind="display", lead=1.03, align="center")
    text(canvas, 92, 1918, "Follow the directions on your pack.", 60, cap_ink, 1864, kind="body", align="center")
    return canvas


def features(art, photos):
    p = art.palette
    canvas = field(art)
    cards = (
        (107, "FORMULA", ("Apple cider vinegar", "Effervescent tablets", "Dissolves in water")),
        (1044, "EXPERIENCE", ("Fruit-flavoured fizz", art.name.upper(), art.cue)),
    )
    for x, heading, items in cards:
        block(canvas, (x, 672, x + 895, 1850), CREAM, 140)
        text(canvas, x + 65, 901, ["THE FIZ", heading], 105, p.deep, 765, lead=.94, align="center")
        for i, item in enumerate(items):
            y = 1265 + i * 160
            if i:
                block(canvas, (x + 126, y - 38, x + 769, y - 32), mix(p.accent, CREAM, .74))
            text(canvas, x + 65, y, item, 63, p.deep, 765, kind="body", align="center")
    surface_shadow(canvas, 573, 771, 562, .34)
    object_at(canvas, art.tablet, 560, 780, width=494)
    surface_shadow(canvas, 1491, 799, 453, .40)
    object_at(canvas, art.front, 1488, 804, height=751, axis=art.axis)
    object_at(canvas, ImageOps.mirror(art.fruit), 105, 372, width=488)
    surface_shadow(canvas, 1795, 2028, 735, .53)
    edge_width = min(550, round(415 * art.fruit.width / art.fruit.height))
    object_at(canvas, art.fruit, 1871, 2086, width=edge_width)
    return canvas


def experience_frame(photo, art, angle, label, show_pack=False):
    frame = Image.new("RGBA", (826, 1264), CREAM)
    scene = fit(photo, (740, 1074), (.5, .47)).convert("RGBA")
    if show_pack:
        pack = scale_to(art.front, height=.198).rotate(7, Image.Resampling.BICUBIC, expand=True)
        offset_shadow(scene, pack, (58, 601), offset=(12, 13), radius=14, strength=.36)
        scene.alpha_composite(pack, (58, 601))
    frame.alpha_composite(scene, (43, 49))
    text(frame, 43, 1162, label, 77, art.palette.deep, 730, kind="body")
    return frame.rotate(angle, Image.Resampling.BICUBIC, expand=True)


def experience(art, photos):
    canvas = field(art)
    first = experience_frame(photos["prep"], art, 4, "Prepare", show_pack=True)
    second = experience_frame(photos["enjoy"], art, -5, "Enjoy")
    offset_shadow(canvas, first, (96, 597), offset=(28, 32), radius=36, strength=.43)
    canvas.alpha_composite(first, (96, 597))
    offset_shadow(canvas, second, (1032, 118), offset=(27, 35), radius=37, strength=.42)
    canvas.alpha_composite(second, (1032, 118))
    text(canvas, 103, 107, ["REAL ROUTINES.", "REFRESHING", "MOMENTS."], 136, CREAM, 945, kind="hero", lead=.90)
    return canvas


def main():
    source = Path(sys.argv[1])
    assets = ROOT / "public/assets"
    requested = sys.argv[2:] or SHEETS.keys()
    cv2.setNumThreads(2)
    plates = ("trophy", "flatlay", "effervescence", "vinegar", "prep", "enjoy")
    photos = {name: open_image(SOURCE / f"{name}.webp") for name in plates}
    photos["pour"] = open_image(SOURCE.parent / "marketing/pour.webp")
    layouts = (hero, lifestyle, highlights, ingredient_story, preparation, features, experience)

    for slug in requested:
        sheet = open_image(source / SHEETS[slug])
        tube, axis = front_cutout(assets, slug)
        art = Artwork(palette(sheet, slug), slug.replace('-', ' ').title(), FLAVOUR_CUES[slug], tube, axis,
                      fruit_cutout(assets / "ingredients" / f"inside-{slug}-d.webp"), tablet_cutout(source, assets, slug))
        target = ROOT / "public/products" / slug / "gallery"
        masters = ROOT / "production/out/marketing-gallery" / slug
        (target / "thumbs").mkdir(parents=True, exist_ok=True)
        masters.mkdir(parents=True, exist_ok=True)
        for file, layout in zip(SLIDES, layouts, strict=True):
            export(layout(art, photos), target, masters, file)
        print(f"{slug}: seven gallery graphics", flush=True)


if __name__ == "__main__":
    main()
