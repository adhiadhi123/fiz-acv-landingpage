"""
Vectorise the FIZ wordmark from the supplied Green Apple product photograph.
1. detect tube silhouette -> cylinder centre/radius
2. unwrap the cylinder curvature (inverse orthographic cylindrical projection)
3. threshold the dark-green ink, keep the letter components
4. trace contours -> polygon approximation -> axis snapping -> SVG
Usage: python -I trace_logo.py <fiz-2.png> <out_dir>
"""
import sys, cv2, numpy as np, json
src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src)
H, W = im.shape[:2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)
L = lab[..., 0].astype(np.float32)

# --- 1. tube edges over the cream label band (rows 300-420 are cream, above the logo)
lefts, rights = [], []
for y in range(300, 430, 4):
    row = L[y]
    bright = np.where(row > 200)[0]
    bright = bright[(bright > 250) & (bright < 780)]
    if len(bright) < 50: continue
    lefts.append(bright.min()); rights.append(bright.max())
xl, xr = np.median(lefts), np.median(rights)
cx, R = (xl + xr) / 2, (xr - xl) / 2
print(f"tube centre x={cx:.1f} radius={R:.1f}px")

# --- 2. unwrap: output u spans angle -70..70 deg at arc-length resolution (scale 3x)
S = 3
th_max = np.deg2rad(70)
n_u = int(2 * th_max * R * S)
y0, y1 = 420, 830
n_v = (y1 - y0) * S
th = np.linspace(-th_max, th_max, n_u)
mapx = np.tile((cx + R * np.sin(th)).astype(np.float32), (n_v, 1))
mapy = np.repeat(np.linspace(y0, y1, n_v, dtype=np.float32)[:, None], n_u, 1)
unw = cv2.remap(im, mapx, mapy, cv2.INTER_CUBIC)
cv2.imwrite(f"{out}/logo_unwrapped.png", unw)

# --- 3. ink mask: dark & saturated-green pixels
hsv = cv2.cvtColor(unw, cv2.COLOR_BGR2HSV)
Lu = cv2.cvtColor(unw, cv2.COLOR_BGR2LAB)[..., 0]
mask = ((Lu < 120) & (hsv[..., 1] > 90)).astype(np.uint8) * 255
raw = mask.copy()
mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
mask = cv2.rotate(mask, cv2.ROTATE_90_CLOCKWISE)   # text reads left -> right
raw = cv2.rotate(raw, cv2.ROTATE_90_CLOCKWISE)
# restore the hairline I|Z gap that closing fused: the I stem is the run of columns that are
# (almost) fully inked over the letter height; the gap is the weakest raw column right after it
ys_, xs_ = np.where(mask > 0); t0, t1 = ys_.min(), ys_.max()
dens = (raw[t0:t1] > 0).mean(0)
# I stem begins at the left edge of the 2nd connected component (I+Z fused) and runs while
# the column stays heavily inked in the closed mask
nn, ll, st, _ = cv2.connectedComponentsWithStats(mask)
order = sorted(range(1, nn), key=lambda i: -st[i, cv2.CC_STAT_AREA])[:2]
iz = max(order, key=lambda i: st[i, cv2.CC_STAT_LEFT])
x0 = st[iz, cv2.CC_STAT_LEFT]
cd = (mask[t0:t1] > 0).mean(0)
x = x0
while cd[x] <= 0.9: x += 1
xs0 = x
while cd[x] > 0.9: x += 1
istem = np.arange(xs0, x)
xg = istem[-1] + 1 + int(np.argmin(dens[istem[-1] + 1: istem[-1] + 25]))
print("I stem cols", istem[0], istem[-1], "gap col", xg, "density", round(float(dens[xg]), 3))
band = np.zeros_like(mask); band[:, xg - 2: xg + 3] = 255
gap = cv2.bitwise_and(cv2.bitwise_not(raw), band)
gap = cv2.dilate(gap, np.ones((1, 3), np.uint8))
mask = cv2.bitwise_and(mask, cv2.bitwise_not(gap))
n, lbl, stats, cent = cv2.connectedComponentsWithStats(mask)
comps = sorted([(stats[i, cv2.CC_STAT_AREA], i) for i in range(1, n)], reverse=True)
print("components:", [(a, tuple(stats[i, :4])) for a, i in comps[:8]])
big = [i for a, i in comps if a > 0.02 * comps[0][0] and stats[i, cv2.CC_STAT_HEIGHT] > 0.5 * stats[comps[0][1], cv2.CC_STAT_HEIGHT]]
letters = np.isin(lbl, big).astype(np.uint8) * 255
ys, xs = np.where(letters > 0)
bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
letters = letters[by0:by1 + 1, bx0:bx1 + 1]
cv2.imwrite(f"{out}/logo_mask.png", letters)

# --- 4. contours -> polygons, normalised to a 1000-unit cap height
h = letters.shape[0]; sc = 1000.0 / h
blur = cv2.GaussianBlur(letters, (0, 0), 1.2)
_, bw = cv2.threshold(blur, 127, 255, cv2.THRESH_BINARY)
cnts, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
polys = []
for c in cnts:
    if cv2.contourArea(c) < 200: continue
    ap = cv2.approxPolyDP(c, 1.6, True)[:, 0, :].astype(np.float64) * sc
    polys.append(ap)

# --- axis snapping (edge-wise, then global with bounded cluster span)
def snap_edges(p, tan=0.07):
    for _ in range(3):
        for k in range(len(p)):
            a, b = p[k], p[(k + 1) % len(p)]
            dx, dy = b[0] - a[0], b[1] - a[1]
            if abs(dy) <= tan * abs(dx):
                m = (a[1] + b[1]) / 2; a[1] = b[1] = m
            elif abs(dx) <= tan * abs(dy):
                m = (a[0] + b[0]) / 2; a[0] = b[0] = m
for p in polys: snap_edges(p)
def snap(polys, axis, tol):
    vals = np.sort(np.concatenate([p[:, axis] for p in polys]))
    clusters = [[vals[0]]]
    for v in vals[1:]:
        (clusters[-1].append(v) if v - clusters[-1][0] < tol else clusters.append([v]))
    centres = np.array([np.mean(c) for c in clusters if len(c) > 1])
    if not len(centres): return
    for p in polys:
        for k in range(len(p)):
            j = int(np.argmin(abs(centres - p[k, axis])))
            if abs(p[k, axis] - centres[j]) < tol / 2: p[k, axis] = round(centres[j], 1)
snap(polys, 1, 14)
# drop collinear duplicates
clean = []
for p in polys:
    keep = []
    for k in range(len(p)):
        a, b, c = p[k - 1], p[k], p[(k + 1) % len(p)]
        if np.allclose(a, b, atol=0.5): continue
        cross = (b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0])
        if abs(cross) < 1e-6 * (np.hypot(*(b-a)) * np.hypot(*(c-b)) + 1): continue
        keep.append(b)
    clean.append(np.array(keep))
vbw = round(letters.shape[1] * sc, 1)
d = " ".join("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in p) + " Z" for p in clean)
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vbw} 1000" fill="currentColor"><path fill-rule="evenodd" d="{d}"/></svg>\n'
open(f"{out}/fiz-wordmark.svg", "w").write(svg)
json.dump({"viewBox": [0, 0, vbw, 1000], "d": d}, open(f"{out}/fiz-wordmark.json", "w"))
# verification render
ver = np.zeros((1000, int(vbw) + 1), np.uint8)
cv2.fillPoly(ver, [p.astype(np.int32) for p in clean], 255)
cmp = np.hstack([cv2.resize(letters, (ver.shape[1], 1000)), ver])
cv2.imwrite(f"{out}/logo_verify.png", cmp)
print("viewBox width", vbw, "polygons", len(clean), "points", sum(len(p) for p in clean))
