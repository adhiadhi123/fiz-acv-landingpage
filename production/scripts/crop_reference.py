"""Crop the inset animation from the portrait screen-recording and build a detailed sheet."""
import sys, cv2, numpy as np
src, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(src); frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
g = cv2.cvtColor(frames[-1], cv2.COLOR_BGR2GRAY)
# locate inset: find the rectangle border by looking for long horizontal/vertical edges in central band
ys, xs = np.where(g[500:1400] > -1)
crop = (650, 1255, 75, 1005)  # y0,y1,x0,x1 (refined visually)
y0,y1,x0,x1 = crop
times = [0.2,0.4,0.6,0.8,1.0,1.2,1.4,1.6,1.8,2.0,2.2,2.4,2.6,2.8,3.0,3.5]
thumbs=[]
for t in times:
    j=min(len(frames)-1,int(t*30)); c=frames[j][y0:y1,x0:x1].copy()
    # boost exposure x2.2 so dark detail is visible for analysis
    c=np.clip(c.astype(np.float32)*2.2,0,255).astype(np.uint8)
    cv2.putText(c,f"{t:.1f}s",(12,36),cv2.FONT_HERSHEY_SIMPLEX,1.1,(255,255,255),2)
    thumbs.append(cv2.resize(c,(465,int(465*(y1-y0)/(x1-x0)))))
rows=[np.hstack(thumbs[r*4:(r+1)*4]) for r in range(4)]
cv2.imwrite(f"{out}/inset_sheet.jpg",np.vstack(rows))
