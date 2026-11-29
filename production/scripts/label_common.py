"""Shared geometry detection for the multi-angle packaging sheets (1448x1086)."""
import cv2, numpy as np

WINDOWS = {"front": (90, 400), "side": (440, 730), "back": (760, 1060)}

def detect_views(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    gx = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3))
    # vertical edges that persist over the label body (rows 160-860)
    prof = np.median(gx[160:860], axis=0)
    prof = np.convolve(prof, np.ones(3) / 3, mode="same")
    views = {}
    for name, (a, b) in WINDOWS.items():
        seg = prof[a:b]
        mid = (b - a) // 2
        left = a + int(np.argmax(seg[: mid]))
        right = a + mid + int(np.argmax(seg[mid:]))
        views[name] = {"x0": left, "x1": right, "cx": (left + right) / 2, "R": (right - left) / 2}
    # rows: cap/label junction = strongest dark->light transition 100..180 in front centre band
    cx = int(views["side"]["cx"])
    col = g[:, cx - 40: cx + 40].mean(1)
    dy = np.diff(cv2.GaussianBlur(col.reshape(-1, 1), (1, 3), 0).ravel())
    top = 100 + int(np.argmax(np.abs(dy[100:180]))) + 3
    # bottom of the printed label = strongest transition 900..1000 (label -> white base rim)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    s = hsv[:, cx - 40: cx + 40, 1].astype(np.float32).mean(1)
    ds = np.diff(cv2.GaussianBlur(s.reshape(-1, 1), (1, 3), 0).ravel())
    bottom = 900 + int(np.argmin(ds[900:1000]))
    return views, top, bottom
