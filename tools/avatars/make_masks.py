"""Cut-out and colour-zone masks for flat cel-shaded chibi frames (see docs/avatar-chibi/CHARTE-AVATARS.md).

Usage: python tools/avatars/make_masks.py docs/avatar-chibi/avatars/pulsar [...]
Reads <avatar>/avatar.json ({"outfit", "zones": {zone: [seed hex, ...]}, "skins": [{"outfit", "zones"?}]})
and the grey frames <avatar>/<outfit>/<pose>.png written by split_sheet.py, for the base outfit and
each skin outfit already split (a skin may add or change seeds). Writes, per outfit and pose:
  <pose>-cut.png       RGBA cut-out, edges cleaned of the grey background
  <pose>-zones-a.png   zone masks in R, G, B (alpha opaque: browsers premultiply alpha)
  <pose>-zones-b.png   next three zones
and <avatar>/<outfit>/zones.derived.json: zone -> mask channel and source colour (median).

Zones are colour roles: each pixel goes to the zone whose seed colour is nearest in OKLab
(lightness counts half, so a shadow stays in its zone). The plum line art (dark pixels) is in
no zone, so a palette never recolours it. Two parts painted in the same colour share a zone.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

POSES = ['neutral', 'happy', 'sad']
GREY = 128
LOW, HIGH = 4, 28  # distance to the grey background: soft edge between the two
INK_L = (0.27, 0.31)  # OKLab lightness ramp: below = line art, above = painted fill
L_WEIGHT = 0.5
# A detached piece smaller than this share of the figure is a bit of the neighbouring pose caught by the
# split (0.02 to 0.5 % seen, 2026-12-08), or a speck: dropped. Bigger detached pieces stay.
FRAGMENT_SHARE = 0.01

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
               [0.2119034982, 0.6806995451, 0.1073969566],
               [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
               [1.9779984951, -2.4285922050, 0.4505937099],
               [0.0259040371, 0.7827717662, -0.8086757660]])


def oklab(rgb):
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return np.cbrt(lin @ M1.T) @ M2.T


def hex_rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cut_out(rgb):
    """Every pixel near the background grey becomes transparent, enclosed gaps (arm against head) included.
    shortcut: assumes no paint within HIGH of #808080, true for the charter palette; add a hole-size rule if one appears."""
    alpha = drop_fragments(smooth(np.abs(rgb - GREY).max(axis=2), LOW, HIGH))
    a = np.clip(alpha, 0.05, 1)[..., None]
    clean = np.where(((alpha > 0) & (alpha < 1))[..., None], np.clip((rgb - (1 - a) * GREY) / a, 0, 255), rgb)
    return clean, alpha


def drop_fragments(alpha):
    """Alpha with the detached pieces (4-connected, alpha > 0) under FRAGMENT_SHARE of the largest set to 0.
    Labels row runs with a union-find: no scipy needed."""
    fg = alpha > 0
    runs, parent, prev = [], [], []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y in range(fg.shape[0]):
        d = np.diff(np.concatenate(([0], fg[y].astype(np.int8), [0])))
        cur, j = [], 0
        for x0, x1 in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
            i = len(runs)
            runs.append((y, x0, x1))
            parent.append(i)
            cur.append(i)
            while j < len(prev) and runs[prev[j]][2] <= x0:
                j += 1
            k = j
            while k < len(prev) and runs[prev[k]][1] < x1:
                parent[find(i)] = find(prev[k])
                k += 1
        prev = cur
    if not runs:
        return alpha
    area = {}
    for i, (_, x0, x1) in enumerate(runs):
        r = find(i)
        area[r] = area.get(r, 0) + x1 - x0
    keep = max(area.values()) * FRAGMENT_SHARE
    out = alpha.copy()
    for i, (y, x0, x1) in enumerate(runs):
        if area[find(i)] < keep:
            out[y, x0:x1] = 0
    return out


def classify(rgb, alpha, zones):
    lab = oklab(rgb) * np.array([L_WEIGHT, 1, 1])
    names, seeds = [], []
    for name, hexes in zones.items():
        for h in hexes:
            names.append(name)
            seeds.append(oklab(hex_rgb(h)[None])[0] * np.array([L_WEIGHT, 1, 1]))
    d = ((lab[:, :, None, :] - np.array(seeds)[None, None]) ** 2).sum(-1)
    nearest = np.array(names)[d.argmin(-1)]
    paint = (alpha > 0.5) * smooth(oklab(rgb)[..., 0], *INK_L)
    return {z: (nearest == z) * paint for z in zones}


def save_masks(masks, path):
    one = np.ones(masks[0].shape)
    chans = masks + [np.zeros_like(one)] * (3 - len(masks))
    Image.fromarray((np.dstack(chans + [one]) * 255 + 0.5).astype(np.uint8)).save(path, optimize=True)


def main(folders):
    for folder in map(Path, folders):
        spec = json.loads((folder / 'avatar.json').read_text(encoding='utf-8'))
        for skin in [{'outfit': spec['outfit']}, *spec.get('skins', [])]:
            out = folder / skin['outfit']
            if not (out / 'neutral.png').exists():
                print(f'{folder.name}/{skin["outfit"]}: pas encore de planche découpée, ignorée')
                continue
            masks_for(out, {**spec['zones'], **skin.get('zones', {})})


def masks_for(out, zones):
    """The cut-outs, zone masks and zones.derived.json of one outfit (`out`: <avatar>/<outfit>)."""
    assert len(zones) <= 6, 'two mask textures hold six zones at most'
    order = list(zones)
    derived = {'zones': {}, 'coverage': {}}
    for pose in POSES:
        rgb = np.asarray(Image.open(out / f'{pose}.png').convert('RGB')).astype(np.float32)
        clean, alpha = cut_out(rgb)
        masks = classify(clean, alpha, zones)
        Image.fromarray(np.dstack([clean, alpha * 255]).round().astype(np.uint8)).save(out / f'{pose}-cut.png', optimize=True)
        save_masks([masks[z] for z in order[:3]], out / f'{pose}-zones-a.png')
        if order[3:]:
            save_masks([masks[z] for z in order[3:]], out / f'{pose}-zones-b.png')
        opaque = (alpha > 0.5).sum()
        derived['coverage'][pose] = {z: round(float((masks[z] > 0.5).sum() / opaque), 3) for z in order}
        derived['coverage'][pose]['lineArt'] = round(1 - sum(derived['coverage'][pose].values()), 3)
        if pose == 'neutral':
            for i, z in enumerate(order):
                sel = masks[z] > 0.9
                med = np.median(clean[sel], axis=0) if sel.any() else np.full(3, GREY)
                derived['zones'][z] = {'map': f'{i // 3}.{"rgb"[i % 3]}', 'source': '#%02x%02x%02x' % tuple(int(v) for v in med)}
    (out / 'zones.derived.json').write_text(json.dumps(derived, indent=2) + '\n', encoding='utf-8')
    print(f'{out.parent.name}/{out.name}', json.dumps(derived['zones']), json.dumps(derived['coverage']['neutral']))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
