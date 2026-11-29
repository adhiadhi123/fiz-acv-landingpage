"""Extract evenly spaced frames + a contact sheet from the reference video (OpenCV)."""
import sys, cv2, numpy as np
src, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
print(f"fps={fps} frames={n} size={w}x{h} dur={n/fps:.2f}s")
frames = []
i = 0
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f); i += 1
idx = np.linspace(0, len(frames)-1, 24).astype(int)
thumbs = []
for k, j in enumerate(idx):
    f = frames[j].copy()
    cv2.imwrite(f"{out}/frame_{k:02d}_{j/fps:.2f}s.jpg", f)
    t = cv2.resize(f, (480, int(480*h/w)))
    cv2.putText(t, f"{j/fps:.2f}s", (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255,255,255), 2)
    thumbs.append(t)
rows = [np.hstack(thumbs[r*4:(r+1)*4]) for r in range(6)]
cv2.imwrite(f"{out}/contact_sheet.jpg", np.vstack(rows))
# per-frame mean brightness / green dominance curve
for j in range(0, len(frames), max(1, len(frames)//36)):
    f = frames[j].astype(np.float32)
    print(f"{j/fps:5.2f}s  mean={f.mean():6.2f}  G={f[...,1].mean():6.2f}  R={f[...,2].mean():6.2f}  max={f.max():.0f}")
