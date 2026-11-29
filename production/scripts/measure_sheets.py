"""Measure tube silhouettes (x-extent per view, cap/label/bottom rows) in each multi-angle sheet."""
import sys, cv2, numpy as np, glob, os, json
out = sys.argv[2]; res = {}
for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    im = cv2.imread(p); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    S = hsv[..., 1].astype(np.float32); V = hsv[..., 2].astype(np.float32)
    # saturated flavour band near the bottom spans the full tube width in all three views
    band = (S[860:930] > 110).mean(0)
    cols = np.where(band > 0.5)[0]
    runs = np.split(cols, np.where(np.diff(cols) > 3)[0] + 1)
    runs = [r for r in runs if len(r) > 120][:3]
    views = []
    for r in runs:
        x0, x1 = int(r[0]), int(r[-1]); cx = (x0 + x1) / 2
        col = slice(int(cx) - 30, int(cx) + 30)
        # cap = bright, low-saturation white above the label; find the cap/label junction by the
        # first strong horizontal edge in the centre column below the cap
        prof = cv2.GaussianBlur(V[:, col].mean(1).reshape(-1, 1), (1, 5), 0).ravel()
        sat = S[:, col].mean(1)
        bottom = int(np.where((S[:, col].mean(1) > 60))[0].max())
        views.append(dict(x0=x0, x1=x1, cx=cx, R=(x1 - x0) / 2, bottom=bottom))
    res[os.path.basename(p)] = views
    print(os.path.basename(p), [(v['x0'], v['x1'], v['bottom']) for v in views])
json.dump(res, open(out, 'w'), indent=1)
