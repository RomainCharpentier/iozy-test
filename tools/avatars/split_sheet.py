"""Split 3-pose model sheets (neutral, happy, sad side by side on flat grey) into aligned
portrait frames: 1024x1536, grey #808080 background, feet on the same ground line.

Usage: python tools/avatars/split_sheet.py docs/avatar-chibi/avatars/pulsar:studio [...more avatar:outfit]
Reads <avatar>/source/<outfit>.png (a skin's repainted outfit) or else <avatar>/source/model-sheet.png,
writes <avatar>/<outfit>/{neutral,happy,sad}.png.
One scale for every figure of every sheet given, so the collection keeps the same size; a skin
(another outfit of an avatar whose base outfit is already split) takes the base outfit's height.
The outputs are test assets derived from reference sheets, not production art.
"""
import json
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


def skin_scale(folder, outfit, figs):
    """A skin's scale: its neutral figure as tall as the base outfit's (already split), so the
    character keeps its size. None for the base outfit itself.
    A skin with `"scale": "sheet"` in avatar.json keeps the base sheet's factor instead (ChatGPT
    draws a skin at its base sheet's scale; a lower hat would otherwise enlarge the whole body).
    A number (`"scale": 0.8`) multiplies that factor, for a sheet drawn bigger or smaller.
    shortcut: without it, matches the whole height; a skin much taller or shorter than the base (a
    hat, a crouch) shrinks or grows the head."""
    spec_file = folder / 'avatar.json'
    if not spec_file.exists():
        return None

    spec = json.loads(spec_file.read_text(encoding='utf-8'))
    base = spec.get('outfit')
    ref = folder / str(base) / 'neutral.png'
    if outfit == base or not ref.exists():
        return None
    img = np.asarray(Image.open(ref).convert('RGB')).astype(int)
    rows = np.where((np.abs(img - BG).max(axis=2) > HIGH).sum(axis=1) > 2)[0]
    skin = next((s for s in spec.get('skins', []) if s.get('outfit') == outfit), {})
    scale = skin.get('scale')
    if scale == 'sheet' or isinstance(scale, (int, float)):
        # the skin sheet is drawn at the base sheet's scale (a lower hat, a taller coiffe): same factor;
        # a number corrects a sheet ChatGPT drew bigger or smaller (head measured against the base)
        _, base_figs = figures(Image.open(folder / 'source' / 'model-sheet.png'))
        (x0, y0, x1, y1), _ = base_figs[0]
    else:
        (x0, y0, x1, y1), _ = figs[0]
    factor = scale if isinstance(scale, (int, float)) else 1
    return factor * (rows[-1] - rows[0] + 1) / (y1 - y0)


def base_scale(folder, figs):
    """The base outfit's own height, when avatar.json sets one (`"height"`, neutral figure, in frame pixels)."""
    spec_file = folder / 'avatar.json'
    height = json.loads(spec_file.read_text(encoding='utf-8')).get('height') if spec_file.exists() else None
    (_, y0, _, y1), _ = figs[0]
    return height and height / (y1 - y0)


def main(args):
    jobs = []
    for arg in args:
        folder, outfit = arg.rsplit(':', 1)
        own = Path(folder) / 'source' / f'{outfit}.png'
        sheet = Image.open(own if own.exists() else Path(folder) / 'source' / 'model-sheet.png')
        bg, figs = figures(sheet)
        jobs.append((Path(folder), outfit, sheet, bg, figs))
    tallest = max(b[3] - b[1] for *_, figs in jobs for b, _ in figs)
    scale = TARGET_H / tallest
    for folder, outfit, sheet, bg, figs in jobs:
        (folder / outfit).mkdir(parents=True, exist_ok=True)
        s = skin_scale(folder, outfit, figs) or base_scale(folder, figs) or scale
        for pose, (bbox, feet_x) in zip(POSES, figs):
            frame(sheet, bg, bbox, feet_x, s).save(folder / outfit / f'{pose}.png')
            print(f'{folder.name}/{outfit}/{pose}.png  bbox={bbox}  feet_x={feet_x:.0f}')
    print(f'scale x{scale:.3f} (tallest figure {tallest} px -> {TARGET_H:.0f} px)')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
