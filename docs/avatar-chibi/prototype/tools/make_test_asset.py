#!/usr/bin/env python3
"""Builds TEST assets from the Pulsar reference images (the only high-quality art we have).

These are NOT production assets: the sources are 300 px raster references, the cut-out and the
zone masks are derived automatically. They exist to prove the raster pipeline end to end.
Production assets follow the spec in the dossier (layered 2048 px sources, hand-checked masks).

Usage: python3 -I tools/make_test_asset.py <kit references dir> <out assets dir>
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# ---------- colour helpers (OKLab, as in the engine) ----------
def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def to_oklab(rgb):
    lin = srgb_to_lin(rgb / 255.0)
    m1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
                   [0.2119034982, 0.6806995451, 0.1073969566],
                   [0.0883024619, 0.2817188376, 0.6299787005]])
    lms = np.cbrt(lin @ m1.T)
    m2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                   [1.9779984951, -2.4285922050, 0.4505937099],
                   [0.0259040371, 0.7827717662, -0.8086757660]])
    return lms @ m2.T

def lch(lab):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    return L, np.hypot(a, b), (np.degrees(np.arctan2(b, a)) + 360) % 360

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def poly_mask(size, pts, blur=0):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    if blur:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m, dtype=np.float32) / 255

def ellipse_pts(cx, cy, rx, ry, rot, n=48):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c, s = np.cos(np.radians(rot)), np.sin(np.radians(rot))
    x, y = np.cos(t) * rx, np.sin(t) * ry
    return np.stack([cx + x * c - y * s, cy + x * s + y * c], 1)

def ribbon(pts, half):
    pts = np.array(pts, float)
    d = np.gradient(pts, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1) / np.linalg.norm(d, axis=1, keepdims=True)
    return np.concatenate([pts + n * half, (pts - n * half)[::-1]])

def close_gaps(alpha, r=2):
    """ink lines are as dark as the background: close gaps thinner than ~2r px so outlines stay opaque"""
    m = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255)
    m = m.filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.MinFilter(2 * r + 1))
    return np.maximum(alpha, np.asarray(m, dtype=np.float32) / 255)

def decontaminate(rgb, alpha, border_lab):
    """remove the dark background that bleeds into soft edges, so the cut-out also works on a light theme"""
    keep = border_lab[:, 0] < 0.36
    bg = np.median(lab_to_rgb(border_lab[keep]), axis=0)
    a = np.clip(alpha, 0.05, 1)[..., None]
    fixed = np.clip((rgb - (1 - a) * bg) / a, 0, 255)
    edge = ((alpha > 0.02) & (alpha < 0.98))[..., None]
    return np.where(edge, fixed, rgb)

def lab_to_rgb(lab):
    m = np.array([[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.2914855480]])
    lms = (lab @ m.T) ** 3
    m2 = np.array([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.7076147010]])
    lin = np.clip(lms @ m2.T, 0, 1)
    return np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * lin ** (1 / 2.4) - 0.055) * 255

def source_colour(rgb, w, alpha):
    sel = (w > 0.8) & (alpha > 0.9)
    if sel.sum() < 12:
        sel = (w > 0.5) & (alpha > 0.5)
    m = np.median(rgb[sel], axis=0) if sel.any() else np.array([128, 128, 128])
    return '#%02x%02x%02x' % tuple(int(v) for v in m)

def to_png(arr, path):
    Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, optimize=True)

def bg_alpha(lab, border_samples, lo, hi):
    """distance to the nearest background sample (the reference backgrounds are dark, glowing purples)"""
    keep = (border_samples[:, 0] < 0.36) & (np.hypot(border_samples[:, 1], border_samples[:, 2]) < 0.12)
    border_samples = border_samples[keep]
    d = np.min(np.linalg.norm(lab[:, :, None, :] - border_samples[None, None], axis=-1), axis=-1)
    return smooth(d, lo, hi)

# ---------- portrait with headphones ----------
def portrait(ref_dir, out):
    src = Image.open(ref_dir / '01-pulsar-portrait.png').convert('RGB').crop((0, 0, 300, 268))
    W, H = src.size
    rgb = np.asarray(src, dtype=np.float32)
    lab = to_oklab(rgb)
    L, C, h = lch(lab)
    S = lambda pts: np.array(pts) / 3.0  # study coordinates (×3) → native

    silhouette = poly_mask((W, H), S([[10, 300], [60, 120], [180, 20], [420, 10], [700, 30], [850, 120], [890, 330], [880, 560],
                                      [860, 700], [900, 790], [900, 804], [190, 804], [130, 760], [40, 640], [0, 520]]), blur=2)
    border = np.concatenate([lab[2:8, ::3].reshape(-1, 3), lab[:120, 2:6].reshape(-1, 3), lab[:150, -6:-2].reshape(-1, 3)])
    alpha = bg_alpha(lab, border[::2], 0.045, 0.11) * silhouette
    hood = poly_mask((W, H), S([[196, 804], [205, 760], [240, 690], [320, 650], [430, 630], [520, 640], [600, 690], [650, 690],
                                [760, 700], [840, 740], [880, 804]]), blur=1)
    closed = close_gaps(np.maximum(alpha, hood))
    alpha = np.maximum(np.maximum(alpha, hood), closed * (1 - smooth(L, 0.17, 0.24))) * np.maximum(silhouette, hood)
    face = poly_mask((W, H), S([[440, 250], [540, 170], [650, 150], [720, 200], [792, 380], [786, 560], [760, 584],
                                [660, 600], [640, 700], [612, 780], [480, 760], [446, 600], [430, 400]]), blur=1)
    cup = poly_mask((W, H), ellipse_pts(*S([335, 487]), 106 / 3, 122 / 3, -14), blur=0.6)
    plate = poly_mask((W, H), ellipse_pts(*S([322, 500]), 82 / 3, 96 / 3, -14), blur=0.5)
    band = poly_mask((W, H), ribbon(S([[318, 410], [288, 318], [300, 220], [356, 150], [430, 108], [510, 86], [580, 80]]), 13), blur=0.6)
    alpha = np.maximum.reduce([alpha, cup, band, face * poly_mask((W, H), S([[450, 200], [780, 200], [780, 600], [450, 600]]))])
    eyes = np.maximum(poly_mask((W, H), S([[450, 330], [600, 330], [600, 400], [450, 400]])), poly_mask((W, H), S([[662, 300], [748, 300], [748, 360], [662, 360]])))

    pinkish = smooth(C, 0.05, 0.09) * ((h > 300) | (h < 20))
    hairlike = pinkish * smooth(L, 0.55, 0.65)
    skinlike = smooth(C, 0.05, 0.08) * (h > 20) * (h < 75) * smooth(L, 0.45, 0.55)
    darkgrey = (1 - smooth(C, 0.03, 0.06)) * (1 - smooth(L, 0.45, 0.55))
    led = plate * pinkish * smooth(L, 0.5, 0.6)
    lowchroma = 1 - smooth(C, 0.035, 0.065)
    accessory = np.clip(cup + band, 0, 1) * lowchroma * (1 - led)
    accessory = np.maximum(accessory, plate * (1 - led) * (1 - hairlike))
    iris = eyes * smooth(C, 0.04, 0.07) * ((h > 330) | (h < 15)) * (1 - smooth(L, 0.62, 0.72))
    outfit = hood * (1 - hairlike) * (1 - face * skinlike)
    skin = face * (1 - hairlike) * (1 - iris) * (1 - outfit) * (1 - accessory)
    skin = np.maximum(skin, skinlike * (1 - accessory) * (1 - hairlike))
    # everything opaque that is not another zone is hair (ink included: the recolour protects near-black lines)
    hair = np.clip(1 - skin - outfit - accessory - led - iris, 0, 1) * (alpha > 0.05)
    # roots vs ends: the dye gets more saturated towards the ends
    tip = hair * smooth(C, 0.12, 0.2)

    to_png(np.dstack([decontaminate(rgb, alpha, border) / 255, alpha]), out / 'portrait.png')
    # masks live in RGB with an opaque alpha: browsers premultiply, so data in A would erase RGB where A = 0
    one, zero = np.ones_like(tip), np.zeros_like(tip)
    to_png(np.dstack([hair, skin, outfit, one]), out / 'portrait-zones-a.png')
    to_png(np.dstack([accessory, iris, led, one]), out / 'portrait-zones-b.png')
    to_png(np.dstack([tip, zero, zero, one]), out / 'portrait-zones-c.png')

    # patch layer: the plate without its baked LEDs (lets the engine draw another light motif)
    plate_rgb = rgb.copy()
    dark = (plate > 0.5) & (led < 0.2) & (L < 0.4)
    fill = np.median(rgb[dark], axis=0) if dark.any() else np.array([30, 26, 40])
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = S([322, 500])
    shade = 1 - 0.25 * np.clip(np.hypot(xx - cx, yy - cy) / 30, 0, 1)
    patch = np.dstack([np.clip(fill[None, None, :] * shade[..., None], 0, 255) / 255, np.clip(plate * 1.05 - 0.02, 0, 1) * (np.maximum(led, plate * 0.999))])
    to_png(patch, out / 'portrait-plate-patch.png')
    zones = {'hair': hair * (1 - tip), 'tip': tip, 'skin': skin, 'outfit': outfit, 'accessory': accessory, 'iris': iris, 'led': led}
    src = {k: source_colour(rgb, v, alpha) for k, v in zones.items()}
    return {'size': [W, H], 'sources': src, 'plate': {'cx': round(float(cx), 1), 'cy': round(float(cy), 1), 'rx': round(82 / 3 * 0.78, 1), 'ry': round(96 / 3 * 0.78, 1), 'rot': -14}}

# ---------- expression heads (planche 03, different look: headband instead of headphones) ----------
def heads(ref_dir, out):
    src = Image.open(ref_dir / '03-pulsar-expressions.png').convert('RGB')
    boxes = {'joy': (6, 0, 102, 92), 'laugh': (102, 0, 198, 92), 'surprise': (198, 0, 294, 92), 'disappointment': (296, 0, 392, 92)}
    for name, box in boxes.items():
        im = src.crop(box)
        rgb = np.asarray(im, dtype=np.float32)
        lab = to_oklab(rgb)
        L, C, h = lch(lab)
        Hh, Ww = L.shape
        border = np.concatenate([lab[:3].reshape(-1, 3), lab[:, :3].reshape(-1, 3), lab[:, -3:].reshape(-1, 3), lab[-3:].reshape(-1, 3)])
        alpha = bg_alpha(lab, border[::2], 0.05, 0.12)
        # the black top/shirt is as dark as the background: keep everything inside the head + shoulders shape
        body = poly_mask((Ww, Hh), [[20, 92], [30, 72], [48, 66], [66, 70], [80, 92]], blur=1)
        inner = poly_mask((Ww, Hh), [[24, 26], [76, 22], [82, 60], [66, 82], [30, 80], [20, 56]], blur=1)
        alpha = close_gaps(np.maximum.reduce([alpha, body, inner]), 2)
        pinkish = smooth(C, 0.05, 0.09) * ((h > 300) | (h < 20)) * smooth(L, 0.5, 0.6)
        skinlike = smooth(C, 0.05, 0.08) * (h > 20) * (h < 75) * smooth(L, 0.42, 0.52)
        center = poly_mask((Ww, Hh), [[28, 30], [70, 26], [78, 60], [62, 80], [34, 76], [24, 56]], blur=2)
        skin = np.clip(np.maximum(skinlike, center * (1 - pinkish)), 0, 1)
        hair = np.clip(1 - skin, 0, 1) * (alpha > 0.05) * (1 - body * (1 - pinkish))
        tip = hair * smooth(C, 0.12, 0.2)
        outfit = body * (1 - skin) * (1 - hair)
        to_png(np.dstack([decontaminate(rgb, alpha, border) / 255, alpha]), out / f'head-{name}.png')
        one, zero = np.ones_like(tip), np.zeros_like(tip)
        to_png(np.dstack([hair, skin, outfit, one]), out / f'head-{name}-zones-a.png')
        to_png(np.dstack([tip, zero, zero, one]), out / f'head-{name}-zones-b.png')
        if name == 'joy':
            zones = {'hair': hair * (1 - tip), 'tip': tip, 'skin': skin, 'outfit': outfit}
            srcs = {k: source_colour(rgb, v, alpha) for k, v in zones.items()}
    return {'size': [96, 92], 'sources': srcs}

if __name__ == '__main__':
    ref_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    a, b = out / 'pulsar-headphones', out / 'pulsar-headband'
    a.mkdir(parents=True, exist_ok=True); b.mkdir(parents=True, exist_ok=True)
    pa, pb = portrait(ref_dir, a), heads(ref_dir, b)
    (a / 'derived.json').write_text(json.dumps(pa, indent=2) + '\n')
    (b / 'derived.json').write_text(json.dumps(pb, indent=2) + '\n')
    print(json.dumps({'headphones': pa, 'headband': pb}))
