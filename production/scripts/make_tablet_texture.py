"""Procedural effervescent-tablet surface (tileable): pressed powder with fine speckles,
colour-matched to the tablets in the supplied product photographs."""
import sys, cv2, numpy as np
out = sys.argv[1]; N = 512; rng = np.random.default_rng(7)
def tile_noise(scale):
    n = rng.random((N // scale, N // scale)).astype(np.float32)
    n = np.tile(n, (3, 3))
    n = cv2.resize(n, (N * 3, N * 3), interpolation=cv2.INTER_CUBIC)
    return n[N:2 * N, N:2 * N]
base = np.array([196, 214, 232], np.float32)               # BGR of the tablet face in the photos
lum = 0.55 * tile_noise(64) + 0.3 * tile_noise(16) + 0.15 * tile_noise(4)
img = base[None, None, :] * (0.93 + 0.12 * lum[..., None])
# speckles: warm ochre flecks (fruit powder) + bright crystals
for count, col, rmin, rmax in ((900, (110, 160, 205), 0.6, 1.8), (500, (150, 190, 220), 0.5, 1.2), (400, (240, 246, 250), 0.5, 1.4)):
    for _ in range(count):
        x, y = rng.integers(0, N, 2); r = rng.uniform(rmin, rmax)
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                cv2.circle(img, (int(x + dx), int(y + dy)), max(1, int(round(r))), col, -1, cv2.LINE_AA)
img = cv2.GaussianBlur(img, (0, 0), 0.6)
cv2.imwrite(f"{out}/tablet-color.webp", np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
bump = (0.6 * tile_noise(8) + 0.4 * tile_noise(2)) * 255
cv2.imwrite(f"{out}/tablet-bump.webp", bump.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
print("ok")
