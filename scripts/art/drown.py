"""Puts Teha's cut-outs under water: cooler, darker in the shadows, a little of their colour left.

Usage: python3 scripts/art/drown.py        (needs numpy and pillow)
Reads src/assets/collage/ and src/assets/coloratura/, writes src/assets/water/*.webp.
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / 'src/assets'
OUT = ROOT / 'water'
# name: (source, longest side, how much of its own colour survives)
THINGS = {
    'cat': ('collage/cat.png', 640, 0.45),
    'coffee': ('collage/iced-coffee.png', 760, 0.6),
    'mirror': ('collage/mirror.png', 860, 0.6),
    'book': ('collage/open-book.png', 860, 0.5),
    'hat': ('collage/witch-hat.png', 860, 0.6),
    'heart': ('collage/map-heart.png', 760, 0.62),
    'building': ('collage/building.png', 860, 0.5),
    'cassette': ('collage/cassette.png', 860, 0.6),
    'rose': ('collage/dried-rose.png', 860, 1.0),
    'paper': ('collage/paper.png', 900, 0.55),
    'fan': ('coloratura/sea-fan.png', 460, 0.5),
}
# used by the shader as they are, only smaller
PLAIN = {'roses': 900, 'hand': 640, 'moon': 420}


def load(path, side):
    im = Image.open(ROOT / path).convert('RGBA')
    im.thumbnail((side, side), Image.LANCZOS)
    return im


for name, (path, side, keep) in THINGS.items():
    im = load(path, side)
    a = np.asarray(im).astype(np.float32) / 255
    rgb, alpha = a[..., :3], a[..., 3:]
    lum = (rgb @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
    c = lum + (rgb - lum) * keep
    shadow, light = np.array([0.02, 0.09, 0.1]), np.array([0.86, 0.93, 0.88])
    c = shadow * (1 - lum) * 0.55 + c * light  # water in the shadows, a cold light on top
    Image.fromarray((np.clip(np.concatenate([c, alpha], -1), 0, 1) * 255).astype(np.uint8), 'RGBA').save(OUT / f'{name}.webp', quality=84, method=6)

for name, side in PLAIN.items():
    load(f'collage/{name}.png', side).save(OUT / f'{name}.webp', quality=84, method=6)
