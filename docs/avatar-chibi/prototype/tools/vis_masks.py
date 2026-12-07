# Debug view of a test asset: composite on green, zones in false colours, alpha, hair-tip weight.
import sys
import numpy as np
from PIL import Image
d, name, out = sys.argv[1], sys.argv[2], sys.argv[3]
k = int(sys.argv[4]) if len(sys.argv) > 4 else 2
L = lambda f: np.asarray(Image.open(f'{d}/{f}').convert('RGBA')).astype(float) / 255
base, a, b = L(f'{name}.png'), L(f'{name}-zones-a.png'), L(f'{name}-zones-b.png')
try:
    c = L(f'{name}-zones-c.png')
except FileNotFoundError:
    c = None
# zones: a.r hair, a.g skin, a.b outfit, b.r accessory (or tip for the heads), b.g iris, b.b led
cols = [(a[..., 0], (1, .36, .6)), (a[..., 1], (1, .75, .3)), (a[..., 2], (.4, .4, 1))]
if c is not None:
    cols += [(b[..., 0], (.3, 1, .9)), (b[..., 1], (.6, 1, .3)), (b[..., 2], (1, 1, 0))]
    tip = c[..., 0]
else:
    tip = b[..., 0]
vis = sum(w[..., None] * np.array(col) for w, col in cols)
vis = np.clip(vis, 0, 1) * base[..., 3:4]
comp = base[..., :3] * base[..., 3:4] + np.array([0.2, 0.8, 0.3]) * (1 - base[..., 3:4])
row = np.concatenate([comp, vis, np.dstack([base[..., 3]] * 3), np.dstack([tip] * 3)], 1)
Image.fromarray((row * 255).astype(np.uint8)).resize((row.shape[1] * k, row.shape[0] * k), Image.NEAREST).save(out)
