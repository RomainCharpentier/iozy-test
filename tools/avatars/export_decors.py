"""Décors peints des fonds : docs/avatar-chibi/decors/source/<id>.png -> public/decors/<id>.webp.

Carrés, réduits à 768 px (assez pour la carte du Profil en 2x), WebP qualité 82.
Usage : python tools/avatars/export_decors.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs/avatar-chibi/decors/source'
OUT = ROOT / 'public/decors'
SIZE = 768

OUT.mkdir(parents=True, exist_ok=True)
for src in sorted(SRC.glob('*.png')):
    img = Image.open(src).convert('RGB')
    side = min(img.size)
    img = img.crop(((img.width - side) // 2, (img.height - side) // 2, (img.width + side) // 2, (img.height + side) // 2))
    img = img.resize((SIZE, SIZE), Image.LANCZOS)
    dest = OUT / f'{src.stem}.webp'
    img.save(dest, 'WEBP', quality=82, method=6)
    print(f'{dest.relative_to(ROOT)}  {dest.stat().st_size // 1024} Ko')
