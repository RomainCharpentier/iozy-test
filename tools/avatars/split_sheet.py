"""Split 3-pose model sheets (neutral, happy, sad side by side on flat grey) into aligned
portrait frames: 1024x1536, grey #808080 background, feet on the same ground line.

Usage: python tools/avatars/split_sheet.py docs/avatar-chibi/avatars/pulsar:studio [...more avatar:outfit]
Reads <avatar>/source/model-sheet.png, writes <avatar>/<outfit>/{neutral,happy,sad}.png.
One scale for every figure of every sheet given, so the collection keeps the same size.
The outputs are test assets derived from reference sheets, not production art.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

POSES = ['neutral', 'happy', 'sad']
W, H = 1024, 1536
GROUND_Y = 1490  # manifest anchor.feet
TARGET_H = 0.85 * H
BG = np.array([128, 128, 128])
LOW, HIGH = 8, 28  # colour distance to the sheet's grey: below = background, above = figure


def figures(sheet):
    """Returns the sheet's background colour and, per pose, (bbox, feet centre x) in sheet pixels."""
    img = np.asarray(sheet.convert('RGB')).astype(int)
    h, w, _ = img.shape
    border = np.concatenate([img[:8].reshape(-1, 3), img[-8:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    mask = np.abs(img - bg).max(axis=2) > HIGH
    cols = mask.sum(axis=0)
    cuts = [0]
    for third in (w / 3, 2 * w / 3):
        lo, hi = int(third - w / 10), int(third + w / 10)
        cuts.append(lo + int(np.argmin(cols[lo:hi])))  # emptiest column near each third
    cuts.append(w)
    out = []
    for x0, x1 in zip(cuts, cuts[1:]):
        m = mask[:, x0:x1]
        ys = np.where(m.sum(axis=1) > 2)[0]
        xs = np.where(m.sum(axis=0) > 2)[0]
        assert len(ys) and len(xs), f'no figure between x={x0} and x={x1}'
        top, bottom = ys[0], ys[-1]
        feet = m[bottom - max(4, (bottom - top) // 25):bottom + 1]
        feet_x = x0 + np.where(feet.any(axis=0))[0].mean()
        out.append(((x0 + xs[0], top, x0 + xs[-1] + 1, bottom + 1), feet_x))
    return bg, out


def frame(sheet, bg, bbox, feet_x, scale):
    """Cuts one figure, scales it and composites it on the grey canvas, feet on GROUND_Y."""
    x0, y0, x1, y1 = bbox
    crop = sheet.convert('RGB').crop(bbox)
    size = (round((x1 - x0) * scale), round((y1 - y0) * scale))
    rgb = np.asarray(crop.resize(size, Image.LANCZOS)).astype(float)
    dist = np.abs(rgb - bg).max(axis=2)
    alpha = np.clip((dist - LOW) / (HIGH - LOW), 0, 1)[..., None]
    left = round(W / 2 - (feet_x - x0) * scale)
    top = round(GROUND_Y - (y1 - y0) * scale)
    assert left >= 0 and top >= 0 and left + size[0] <= W, f'figure does not fit: {left},{top},{size}'
    canvas = np.tile(BG, (H, W, 1)).astype(float)
    region = canvas[top:top + size[1], left:left + size[0]]
    canvas[top:top + size[1], left:left + size[0]] = rgb * alpha + region * (1 - alpha)
    return Image.fromarray(canvas.round().astype(np.uint8))


def main(args):
    jobs = []
    for arg in args:
        folder, outfit = arg.rsplit(':', 1)
        sheet = Image.open(Path(folder) / 'source' / 'model-sheet.png')
        bg, figs = figures(sheet)
        jobs.append((Path(folder), outfit, sheet, bg, figs))
    tallest = max(b[3] - b[1] for *_, figs in jobs for b, _ in figs)
    scale = TARGET_H / tallest
    for folder, outfit, sheet, bg, figs in jobs:
        (folder / outfit).mkdir(parents=True, exist_ok=True)
        for pose, (bbox, feet_x) in zip(POSES, figs):
            frame(sheet, bg, bbox, feet_x, scale).save(folder / outfit / f'{pose}.png')
            print(f'{folder.name}/{outfit}/{pose}.png  bbox={bbox}  feet_x={feet_x:.0f}')
    print(f'scale x{scale:.3f} (tallest figure {tallest} px -> {TARGET_H:.0f} px)')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
