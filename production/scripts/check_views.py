import sys, cv2, glob, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from label_common import detect_views
tiles = []
for p in sorted(glob.glob(os.path.join(sys.argv[1], "*.png")), key=lambda s: int(s.split('-')[-1][:-4])):
    im = cv2.imread(p); v, top, bot = detect_views(im)
    print(os.path.basename(p), {k: (d["x0"], d["x1"]) for k, d in v.items()}, "top", top, "bottom", bot)
    o = im.copy()
    for d in v.values():
        cv2.line(o, (d["x0"], 0), (d["x0"], 1086), (0, 0, 255), 2); cv2.line(o, (d["x1"], 0), (d["x1"], 1086), (0, 0, 255), 2)
    cv2.line(o, (0, top), (1448, top), (255, 0, 0), 2); cv2.line(o, (0, bot), (1448, bot), (255, 0, 0), 2)
    tiles.append(cv2.resize(o[:, :1100], (550, 543)))
rows = [np.hstack(tiles[i:i + 5]) for i in (0, 5)]
cv2.imwrite(sys.argv[2], np.vstack(rows))
