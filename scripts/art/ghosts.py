"""Prepares the pictures the big scroll transitions are made of: four cut-outs and eight rooms.

Usage: python3 scripts/art/ghosts.py        (Pillow, and ffmpeg for the one that moves)
Reads src/assets/source/{woman,house,stairs,doors,room-*}.jpg, writes src/assets/water/*.webp.
What is black water, fog or darkness in the photograph becomes transparency, so that each picture
lies in the page's own water instead of on top of it, and nothing has to be blended while scrolling.
"""
from pathlib import Path
import subprocess
import tempfile
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / 'src/assets'


def load(name: str) -> Image.Image:
    return Image.open(ROOT / 'source' / f'{name}.jpg').convert('RGB')


def ramp(im: Image.Image, lo: float, hi: float) -> Image.Image:
    """0 at `lo`, 255 at `hi` (either way round), smooth in between."""
    def f(v: int) -> int:
        t = min(1.0, max(0.0, (v - lo) / (hi - lo)))
        return round(255 * t * t * (3 - 2 * t))
    return im.point([f(v) for v in range(256)])


def grade(im: Image.Image, dark, light, keep: float) -> Image.Image:
    """Towards the colours of the water: `keep` is how much of its own colour the picture holds on to."""
    grey = im.convert('L')
    tint = Image.merge('RGB', [grey.point([round(d + (l - d) * v / 255) for v in range(256)]) for d, l in zip(dark, light)])
    return Image.blend(tint, im, keep)


def save(im: Image.Image, name: str, quality: int, alpha: int = 80) -> None:
    out = ROOT / 'water' / f'{name}.webp'
    im.save(out, quality=quality, alpha_quality=alpha, method=6)
    print(f'{name}: {im.size[0]}x{im.size[1]}, {out.stat().st_size // 1024} KB')


def floating(im: Image.Image, width: int) -> tuple[Image.Image, Image.Image]:
    """Her, and what is her and not water."""
    w, h = im.size
    im = im.crop((round(w * .14), round(h * .2), round(w * .87), round(h * .86)))
    tall = round(width * im.height / im.width)
    im = im.resize((width, tall), Image.LANCZOS)
    # the ripples around her are not her
    near = Image.new('L', im.size)
    d = ImageDraw.Draw(near)
    W, H = im.size
    d.ellipse((W * .02, -H * .02, W * .98, H * .78), fill=255)
    d.ellipse((W * .3, H * .5, W * .68, H * .99), fill=255)
    near = near.filter(ImageFilter.GaussianBlur(26))
    # blue is the water's; her dress is in the green
    a = ImageChops.multiply(ramp(im.getchannel('G'), 17, 66).filter(ImageFilter.GaussianBlur(.9)), near)
    im = grade(im, (16, 34, 35), (228, 240, 232), .16).filter(ImageFilter.GaussianBlur(.5))
    return im, a


def woman() -> None:
    im, a = floating(load('woman'), 620)
    im.paste((40, 60, 60), mask=a.point(lambda v: 255 if v < 5 else 0))
    im.putalpha(a)
    save(im, 'woman', 62, 45)


def woman_moving() -> None:
    """No one video format has transparency everywhere, so it travels beside the picture: left what she looks like, right where she is."""
    out = ROOT / 'water' / 'woman.mp4'
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / 'source/woman.mp4'), f'{tmp}/%03d.png'], check=True)
        frames = sorted(Path(tmp).glob('*.png'))[:-1]  # the last is the first again
        for f in frames:
            im, a = floating(Image.open(f).convert('RGB'), 480)
            both = Image.new('RGB', (960, im.height // 2 * 2))
            both.paste(im, (0, 0))
            both.paste(a.convert('RGB'), (480, 0))
            both.save(f)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{tmp}/%03d.png', '-c:v', 'libx264', '-crf', '27', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', str(out)], check=True)
    print(f'woman.mp4: {len(frames)} frames, {out.stat().st_size // 1024} KB')


def house() -> None:
    im = load('house').convert('L').crop((150, 430, 2600, 1163))
    # the fog is whatever is brightest around a place
    fog = im.resize((im.width // 16, im.height // 16)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(8)).resize(im.size)
    depth = ImageChops.subtract(fog, im)
    a = ramp(depth, 6, 205)
    # both ends go off into it
    ends = Image.new('L', (im.width, 1))
    ends.putdata([round(255 * min(1, x / 420, (im.width - x) / 420)) for x in range(im.width)])
    a = ImageChops.multiply(a, ends.resize(im.size))
    ink = Image.new('RGB', im.size, (12, 23, 22))
    ink.putalpha(a)
    save(ink.resize((1280, round(1280 * im.height / im.width)), Image.LANCZOS), 'house', 40, 35)


def stairs() -> None:
    im = load('stairs')
    s = im.width
    cx, cy, r = s * .505, s * .505, round(s * .49)
    im = im.crop((round(cx - r), round(cy - r), round(cx + r), round(cy + r))).resize((1200, 1200), Image.LANCZOS)
    # a ring: it fades into the water outside, and in the middle there is a way through
    ring = Image.new('L', (300, 300))
    px = ring.load()
    for y in range(300):
        for x in range(300):
            d = ((x - 149.5) ** 2 + (y - 149.5) ** 2) ** .5 / 150
            out, hole = min(1, max(0, (.985 - d) / .33)), min(1, max(0, (d - .05) / .1))
            px[x, y] = round(255 * out * out * (3 - 2 * out) * hole)
    im = grade(im, (2, 8, 10), (176, 200, 190), .34)
    im.putalpha(ring.resize(im.size, Image.BICUBIC))
    save(im, 'stairs', 58, 60)


def doors() -> None:
    im = load('doors')
    # the gap between them is a hair to the right of the middle
    s = im.width
    off = round(s * .004)
    im = im.crop((off * 2, off, s, s - off)).resize((1200, 1200), Image.LANCZOS)
    save(grade(im, (3, 9, 11), (190, 208, 200), .4), 'doors', 60)


# how bright each room is allowed to get: words have to be readable in front of all of them
ROOMS = {'greenhouse': 1.35, 'hotel': .95, 'asylum': .64, 'woods': 1.1, 'tent': .92, 'webs': .62, 'wallpaper': .68, 'camp': 1.7}


def rooms() -> None:
    for name, bright in ROOMS.items():
        im = load(f'room-{name}')
        im = im.resize((1920, round(1920 * im.height / im.width)), Image.LANCZOS)
        # the film grain is laid over it live, so the file needn't carry (and pay for) its own
        im = im.filter(ImageFilter.MedianFilter(3))
        im = im.point([min(255, round(255 * (v / 255 * bright) ** 1.06)) for v in range(256)] * 3)
        save(im, f'room-{name}', 46)


if __name__ == '__main__':
    woman()
    woman_moving()
    house()
    stairs()
    doors()
    rooms()
