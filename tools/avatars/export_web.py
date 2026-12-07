"""Exports chibi avatars to the web: WebP frames + manifest (schema iozytest.avatar/4) + catalogue.

Usage: python tools/avatars/export_web.py docs/avatar-chibi/avatars/pulsar [...]
Reads <avatar>/avatar.json, <avatar>/<outfit>/zones.derived.json and the <pose>-cut.png and
<pose>-zones-a|b.png files written by make_masks.py. Writes into public/avatars/:
  <id>/<outfit>/<pose>.webp            cut-out, 512x768 (lossy, alpha kept)
  <id>/<outfit>/<pose>-zones-a|b.webp  zone masks, 512x768, lossless (lossy noise would leak into the zones)
  <id>/manifest.json
  catalogue.json                       every avatar given on the command line, in order
"""
import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
from PIL import Image

POSES = ['neutral', 'happy', 'sad']
SIZE = (512, 768)  # shortcut: one 512 source; add a 1024 source when a view shows the avatar above ~380 px tall
SCALE = SIZE[0] / 1024
OUT = Path('public/avatars')
# How much of the artist's value each zone keeps (0 = follows the chosen colour, 1 = keeps the drawing)
KEEP_VALUE = {'skin': 0.15, 'hair': 0.35, 'dominant': 0.35, 'accent': 0.4, 'outfitMain': 0.4, 'light': 0.5}


def scaled(box):
    return [round(v * SCALE) for v in box]


def head_box(cut):
    """Square around the head, in 1024 pixels: the top 42 % of the figure (the charter's head is 40 %),
    centred between the 10th and 90th percentiles of its columns so a raised hand barely moves it."""
    solid = np.asarray(cut)[..., 3] > 128
    top = np.where(solid.sum(1) > 3)[0][0]
    side = 0.42 * (1490 - top)
    cols = solid[top:int(top + side)].sum(0).cumsum()
    lo, hi = np.searchsorted(cols, cols[-1] * 0.1), np.searchsorted(cols, cols[-1] * 0.9)
    cx = (lo + hi) / 2
    side *= 1.06
    return [cx - side / 2, top - 0.04 * side, side, side]


def manifest(avatar_id, spec, derived, heads):
    outfit = spec['outfit']
    frames = {}
    for pose in POSES:
        zones = [f'{outfit}/{pose}-zones-a.webp'] + ([f'{outfit}/{pose}-zones-b.webp'] if len(spec['zones']) > 3 else [])
        frames[pose] = {'base': f'{outfit}/{pose}.webp', 'zones': zones}
    zones = {z: {**derived['zones'][z], 'keepValue': KEEP_VALUE.get(z, 0.4)} for z in spec['zones']}
    m = {
        'schema': 'iozytest.avatar/4',
        'id': avatar_id,
        'version': '0.1.0',
        'status': 'test-assets',
        'meta': {'name': {'fr': spec['name']}, 'universe': spec['universe'], 'createdAt': date.today().isoformat()},
        'unlock': {'type': 'starter'},
        'rendering': {
            'canvas': {'width': SIZE[0], 'height': SIZE[1]},
            'sources': [SIZE[0]],
            # one head box for every pose: the feet are anchored, so the zoom stays put when the pose changes
            'framing': {'full': [0, 0, *SIZE], 'head': scaled(heads['neutral'])},
            'anchor': {'feet': scaled([512, 1490])},
        },
        'zones': zones,
        'identity': {},  # the skin is drawn per avatar and never recoloured by the player (decision 2026-12-07)
        'outfits': [{
            'id': outfit,
            'name': {'fr': spec['outfitName']},
            'rarity': 'standard',
            'unlock': {'type': 'starter'},
            'frames': frames,
            'palettes': [{'id': p['id'], 'name': {'fr': p['name']}, 'rarity': 'standard',
                          # 'guest': the grey look of players without an account, never in the catalogue
                          'unlock': {'type': p.get('unlock', 'starter')}, 'values': p['values']} for p in spec['palettes']],
        }],
        'poses': {'required': POSES, 'fallback': {'happy': 'neutral', 'sad': 'neutral'}},
    }
    for z in spec['palettes']:
        unknown = set(z['values']) - set(zones)
        assert not unknown, f'{avatar_id}: palette {z["id"]} colours unknown zones {unknown}'
    return m


def main(folders):
    entries = []
    for folder in map(Path, folders):
        avatar_id = folder.name
        spec = json.loads((folder / 'avatar.json').read_text(encoding='utf-8'))
        src = folder / spec['outfit']
        derived = json.loads((src / 'zones.derived.json').read_text(encoding='utf-8'))
        dst = OUT / avatar_id / spec['outfit']
        dst.mkdir(parents=True, exist_ok=True)
        heads = {}
        for pose in POSES:
            cut = Image.open(src / f'{pose}-cut.png')
            heads[pose] = head_box(cut)
            cut.resize(SIZE, Image.LANCZOS).save(dst / f'{pose}.webp', quality=88, method=6, exact=True)
            for part in 'ab':
                mask = src / f'{pose}-zones-{part}.png'
                if mask.exists():
                    Image.open(mask).convert('RGB').resize(SIZE, Image.LANCZOS).save(dst / f'{pose}-zones-{part}.webp', lossless=True, method=6)
        m = manifest(avatar_id, spec, derived, heads)
        (OUT / avatar_id / 'manifest.json').write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        entries.append({'id': avatar_id, 'version': m['version'], 'path': f'{avatar_id}/manifest.json', 'status': m['status']})
        size = sum(f.stat().st_size for f in (OUT / avatar_id).rglob('*') if f.is_file())
        print(f'{avatar_id}: {len(POSES)} poses, {len(m["zones"])} zones, {size // 1024} KB')
    catalogue = {'schema': 'iozytest.avatar-catalogue/1', 'version': date.today().isoformat(),
                 'starter': {'avatars': [e['id'] for e in entries]}, 'avatars': entries}
    (OUT / 'catalogue.json').write_text(json.dumps(catalogue, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
