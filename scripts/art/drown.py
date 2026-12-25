"""Processes all 19 source photographs into drowned underwater WebP specimens.

Usage: python3 scripts/art/drown.py        (pure Python 3 + Pillow; no numpy required)
Reads src/assets/source/*.jpg, writes src/assets/water/*.webp.
"""
from collections import deque
import hashlib
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / 'src/assets'
SRC = ROOT / 'source'
OUT = ROOT / 'water'
OUT.mkdir(parents=True, exist_ok=True)

# Underwater grading palette (matches the original film-darkroom look)
SHADOW = (0.02, 0.09, 0.10)
LIGHT = (0.86, 0.93, 0.88)


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else hi if v > hi else v


def luma_px(r: int, g: int, b: int) -> float:
    return 0.3 * r + 0.59 * g + 0.11 * b


def sat_px(r: int, g: int, b: int) -> int:
    return max(r, g, b) - min(r, g, b)


def flood_alpha(im: Image.Image, mode: str, thresh: int, feather: int, sat_max: int = 255, extra_seeds=None) -> Image.Image:
    """BFS border flood-fill extracting exterior black or white/gray backdrop with anti-aliased edge."""
    rgb = im.convert('RGB')
    w, h = rgb.size
    px = rgb.load()
    visited = bytearray(w * h)
    bg = bytearray(w * h)
    q = deque()

    def is_bg(x: int, y: int) -> bool:
        r, g, b = px[x, y]
        if mode == 'black':
            return max(r, g, b) <= thresh
        # light/white backdrop
        return min(r, g, b) >= 255 - thresh and sat_px(r, g, b) <= sat_max

    def try_seed(x: int, y: int) -> None:
        if 0 <= x < w and 0 <= y < h:
            idx = y * w + x
            if not visited[idx] and is_bg(x, y):
                visited[idx] = 1
                bg[idx] = 1
                q.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)
    if extra_seeds:
        for sx, sy in extra_seeds:
            try_seed(int(sx * w), int(sy * h))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    visited[idx] = 1
                    if is_bg(nx, ny):
                        bg[idx] = 1
                        q.append((nx, ny))

    # Build initial hard alpha mask from inverse of bg
    a_vals = [0 if bg[i] else 255 for i in range(w * h)]

    # Soften boundary pixels up to 2px inward based on color distance from backdrop
    if feather > 0:
        for y in range(h):
            row = y * w
            for x in range(w):
                idx = row + x
                if bg[idx]:
                    continue
                # Is this pixel adjacent to background?
                adj = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and bg[ny * w + nx]:
                        adj = True
                        break
                if not adj:
                    continue
                r, g, b = px[x, y]
                if mode == 'black':
                    val = max(r, g, b)
                    if val < thresh + feather:
                        a_vals[idx] = int(255 * clamp((val - thresh * 0.6) / max(1.0, feather + thresh * 0.4)))
                else:
                    val = 255 - min(r, g, b)
                    if val < thresh + feather and sat_px(r, g, b) <= sat_max + 20:
                        a_vals[idx] = int(255 * clamp((val - thresh * 0.6) / max(1.0, feather + thresh * 0.4)))

    alpha = Image.new('L', (w, h))
    alpha.putdata(a_vals)
    # Slight blur on alpha softens jagged stair-steps without eating solid interiors
    alpha_soft = alpha.filter(ImageFilter.GaussianBlur(radius=0.8))
    # Keep solid interior firmly 255 and far exterior 0
    a_px = alpha.load()
    as_px = alpha_soft.load()
    out_px_rgb = rgb.copy()
    opx = out_px_rgb.load()

    bg_mean = (255, 255, 255)
    if mode == 'white':
        # Estimate backdrop brightness from corners for accurate un-matting
        cs = [px[4, 4], px[w - 5, 4], px[4, h - 5], px[w - 5, h - 5]]
        bg_mean = tuple(sum(c[i] for c in cs) // 4 for i in range(3))

    for y in range(h):
        row = y * w
        for x in range(w):
            a_orig = a_px[x, y]
            a_s = as_px[x, y]
            if a_orig == 0 and a_s < 16:
                a_final = 0
            elif bg[row + x]:
                a_final = min(a_orig, a_s)
            else:
                a_final = int(clamp((a_s - 20) / 215.0) * 255) if a_s < 235 else 255
            a_px[x, y] = a_final
            # Decontaminate white/light fringes against black water
            if mode == 'white' and 0 < a_final < 252:
                af = max(0.28, a_final / 255.0)
                r, g, b = opx[x, y]
                opx[x, y] = (
                    int(clamp(((r - (1.0 - af) * bg_mean[0]) / af) / 255.0) * 255),
                    int(clamp(((g - (1.0 - af) * bg_mean[1]) / af) / 255.0) * 255),
                    int(clamp(((b - (1.0 - af) * bg_mean[2]) / af) / 255.0) * 255),
                )

    rgba = out_px_rgb.convert('RGBA')
    rgba.putalpha(alpha)
    return rgba


def black_luma_matte(im: Image.Image, floor: float, ceil: float, circular: bool = False) -> Image.Image:
    rgb = im.convert('RGB')
    w, h = rgb.size
    src = rgb.load()
    rgba = rgb.convert('RGBA')
    dst = rgba.load()
    cx, cy = w / 2.0, h / 2.0
    max_r = min(w, h) * 0.44 if circular else 1.0
    for y in range(h):
        for x in range(w):
            r, g, b = src[x, y]
            lum = luma_px(r, g, b)
            a = clamp((lum - floor) / max(1.0, ceil - floor))
            if circular:
                d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
                a *= clamp((max_r - d) / (max_r * 0.08))
            dst[x, y] = (r, g, b, int(a * 255))
    return rgba


def cyanotype_matte(im: Image.Image, crop_box: tuple[float, float, float, float], fg_tint=(162, 186, 182)) -> Image.Image:
    """Extract pale botanical silhouettes from Prussian-blue Anna Atkins cyanotypes."""
    w0, h0 = im.size
    im = im.convert('RGB').crop((
        int(w0 * crop_box[0]), int(h0 * crop_box[1]),
        int(w0 * crop_box[2]), int(h0 * crop_box[3]),
    ))
    w, h = im.size
    px = im.load()
    # Sample median background red channel from border pixels
    border_r = []
    for x in range(0, w, max(1, w // 40)):
        border_r.append(px[x, 4][0])
        border_r.append(px[x, h - 5][0])
    border_r.sort()
    bg_r = border_r[len(border_r) // 2]
    fg_r = 195.0

    rgba = Image.new('RGBA', (w, h))
    dst = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            # Blue background has strong (b - r); pale plant silhouette is much higher in red & balanced
            sep = (r - bg_r) + 0.35 * ((g - r * 0.6) - (b - r) * 0.8)
            raw = (r - (bg_r + 14)) / max(1.0, fg_r - (bg_r + 14))
            # Guard against blue noise in the cyanotype field
            blueness = clamp((b - r - 25) / 70.0)
            a = clamp(raw * (1.0 - blueness * 0.65))
            # Smooth curve so stems stay crisp and paper grain drops to 0
            a = 0.0 if a < 0.08 else clamp((a - 0.08) / 0.72)
            # Natural subtle variation inside the frond (denser white = lighter tint)
            v = 0.68 + 0.32 * clamp(r / 220.0)
            dst[x, y] = (
                int(clamp(fg_tint[0] * v / 255.0) * 255),
                int(clamp(fg_tint[1] * v / 255.0) * 255),
                int(clamp(fg_tint[2] * v / 255.0) * 255),
                int(a * 255),
            )
    return rgba


def cassette_extract(im: Image.Image) -> Image.Image:
    """Straight-on rectangular cut of the cassette shell with clean rounded corners and open spool holes."""
    rgb = im.convert('RGB')
    w, h = rgb.size
    # Exact outer shell bounds measured on grid_cassette.jpg (1280x853)
    x0, y0, x1, y1 = int(w * 0.056), int(h * 0.087), int(w * 0.935), int(h * 0.916)
    crop = rgb.crop((x0, y0, x1, y1))
    cw, ch = crop.size
    mask = Image.new('L', (cw, ch), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, cw - 1, ch - 1], radius=int(min(cw, ch) * 0.036), fill=255)
    # Soften tiny anti-aliasing on rounded shell corners
    mask = mask.filter(ImageFilter.GaussianBlur(radius=0.6))
    rgba = crop.convert('RGBA')
    rgba.putalpha(mask)

    # Flood-fill the two bright inner spool hub holes so water shows right through the cassette
    px = rgba.load()
    for sx_f, sy_f in ((0.278, 0.44), (0.718, 0.44)):
        sx, sy = int(cw * sx_f), int(ch * sy_f)
        visited = bytearray(cw * ch)
        q = deque([(sx, sy)])
        visited[sy * cw + sx] = 1
        while q:
            x, y = q.popleft()
            r, g, b, a = px[x, y]
            if r > 175 and g > 170 and b > 165 and sat_px(r, g, b) < 35:
                px[x, y] = (r, g, b, 0)
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < cw and 0 <= ny < ch:
                        idx = ny * cw + nx
                        if not visited[idx]:
                            visited[idx] = 1
                            q.append((nx, ny))
    # Slightly soften hole edges
    alpha = rgba.split()[3].filter(ImageFilter.GaussianBlur(radius=0.5))
    rgba.putalpha(alpha)
    return rgba


def feather_edge(rgba: Image.Image, side: str, depth_frac: float = 0.08) -> Image.Image:
    w, h = rgba.size
    a = rgba.split()[3]
    px = a.load()
    if side == 'right':
        d = max(1, int(w * depth_frac))
        for x in range(w - d, w):
            k = (w - 1 - x) / max(1, d - 1)
            for y in range(h):
                px[x, y] = int(px[x, y] * k)
    elif side == 'bottom_left':
        d = max(1, int(min(w, h) * depth_frac))
        for y in range(h - d, h):
            ky = (h - 1 - y) / max(1, d - 1)
            for x in range(w):
                px[x, y] = int(px[x, y] * ky)
        for x in range(0, d):
            kx = x / max(1, d - 1)
            for y in range(h):
                px[x, y] = int(px[x, y] * kx)
    rgba.putalpha(a)
    return rgba


def tight_crop(rgba: Image.Image, pad: int = 8, keep_edges=()) -> Image.Image:
    w, h = rgba.size
    # Ignore tiny stray pixels with alpha <= 16
    bin_a = rgba.split()[3].point(lambda v: 255 if v > 16 else 0)
    box = bin_a.getbbox()
    if not box:
        return rgba
    x0 = 0 if 'left' in keep_edges else max(0, box[0] - pad)
    y0 = 0 if 'top' in keep_edges else max(0, box[1] - pad)
    x1 = w if 'right' in keep_edges else min(w, box[2] + pad)
    y1 = h if 'bottom' in keep_edges else min(h, box[3] + pad)
    return rgba.crop((x0, y0, x1, y1))


def grade_and_grain(rgba: Image.Image, seed_name: str, keep: float, plain: bool = False, bright: float = 1.0, grain: float = 3.2) -> Image.Image:
    """Apply dark-water color grade + subtle deterministic analog 35mm film grain."""
    # Tiny optical softening keeps edges organic
    if not plain:
        r, g, b, a = rgba.split()
        rgb = Image.merge('RGB', (r, g, b)).filter(ImageFilter.GaussianBlur(radius=0.3))
        rgba = rgb.convert('RGBA')
        rgba.putalpha(a)

    w, h = rgba.size
    px = rgba.load()
    rng = random.Random(int(hashlib.md5(seed_name.encode()).hexdigest()[:8], 16))
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if plain:
                nr, ng, nb = r, g, b
            else:
                rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
                lum = 0.3 * rf + 0.59 * gf + 0.11 * bf
                cr = lum + (rf - lum) * keep
                cg = lum + (gf - lum) * keep
                cb = lum + (bf - lum) * keep
                nr = (SHADOW[0] * (1.0 - lum) * 0.55 + cr * LIGHT[0]) * 255.0 * bright
                ng = (SHADOW[1] * (1.0 - lum) * 0.55 + cg * LIGHT[1]) * 255.0 * bright
                nb = (SHADOW[2] * (1.0 - lum) * 0.55 + cb * LIGHT[2]) * 255.0 * bright
            if grain > 0:
                gn = rng.uniform(-grain, grain)
                nr += gn
                ng += gn
                nb += gn
            px[x, y] = (
                int(clamp(nr, 0, 255)),
                int(clamp(ng, 0, 255)),
                int(clamp(nb, 0, 255)),
                a,
            )
    return rgba


def drop_specks(rgba: Image.Image, min_pixels: int = 180) -> Image.Image:
    """Remove tiny disconnected noise islands left over from film grain during flood fill."""
    w, h = rgba.size
    a = rgba.split()[3]
    px = a.load()
    seen = bytearray(w * h)
    for y0 in range(h):
        for x0 in range(w):
            i0 = y0 * w + x0
            if seen[i0] or px[x0, y0] <= 12:
                continue
            comp = []
            q = deque([(x0, y0)])
            seen[i0] = 1
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not seen[ni] and px[nx, ny] > 12:
                            seen[ni] = 1
                            q.append((nx, ny))
            if len(comp) < min_pixels:
                for x, y in comp:
                    px[x, y] = 0
    rgba.putalpha(a)
    return rgba


def clear_frame(rgba: Image.Image, width: int = 5) -> Image.Image:
    """The photograph's own border, a pixel wide and half seen-through. A glow would light it up."""
    alpha = Image.new('L', rgba.size, 0)
    inside = (width, width, rgba.width - width, rgba.height - width)
    alpha.paste(rgba.getchannel('A').crop(inside), inside[:2])
    rgba.putalpha(alpha)
    return rgba


def build_all() -> None:
    specs = [
        # Surface roses, moon, hand (plain=True; water.ts applies its own GLSL grade)
        ('roses-1', 'roses-1.jpg', 900, 1.0, True, 1.0, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=50, feather=20)))),
        ('roses-2', 'roses-2.jpg', 900, 1.0, True, 1.0, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=52, feather=20)))),
        ('roses-3', 'roses-3.jpg', 760, 1.0, True, 1.0, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=52, feather=20)))),
        ('moon', 'moon.jpg', 512, 1.0, True, 1.0, lambda im: tight_crop(black_luma_matte(im, floor=12, ceil=65, circular=True), pad=4)),
        ('hand-surface', 'hand-surface.jpg', 704, 1.0, True, 1.0, lambda im: feather_edge(tight_crop(drop_specks(flood_alpha(im, 'black', thresh=32, feather=18)), keep_edges=('left', 'bottom')), 'bottom_left', 0.06)),
        # Mirror interior hand (blended softly behind glass)
        ('hand-mirror', 'hand-mirror.jpg', 640, 0.0, False, 1.0, lambda im: tight_crop(black_luma_matte(im, floor=30, ceil=125), pad=6)),
        # Deep belongings (9 unique specimens)
        ('cat', 'cat.jpg', 900, 0.45, False, 1.06, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=32, feather=18)))),
        ('coffee', 'coffee.jpg', 900, 0.65, False, 1.02, lambda im: process_coffee(im)),
        ('mirror', 'mirror.jpg', 900, 0.55, False, 1.05, lambda im: clear_frame(tight_crop(drop_specks(flood_alpha(im, 'white', thresh=70, feather=18, sat_max=22))))),
        ('book', 'book.jpg', 900, 0.48, False, 0.98, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=46, feather=18)))),
        ('hat', 'hat.jpg', 900, 0.55, False, 1.28, lambda im: process_hat(im)),
        ('heart', 'heart.jpg', 900, 0.52, False, 0.98, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=48, feather=18)))),
        ('building', 'building.jpg', 900, 0.42, False, 1.04, lambda im: tight_crop(drop_specks(flood_alpha(im, 'white', thresh=30, feather=18, sat_max=25)))),
        ('cassette', 'cassette.jpg', 900, 0.25, False, 1.0, lambda im: cassette_extract(im)),
        ('rose', 'rose.jpg', 900, 1.0, False, 1.08, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=32, feather=18)))),
        # Riverbed contact sheet, hand, and two distinct Anna Atkins cyanotype fronds
        ('paper', 'paper.jpg', 900, 0.35, False, 0.92, lambda im: tight_crop(drop_specks(flood_alpha(im, 'black', thresh=28, feather=16)))),
        ('hand-letter', 'hand-letter.jpg', 704, 0.25, False, 1.0, lambda im: feather_edge(tight_crop(drop_specks(flood_alpha(im, 'black', thresh=34, feather=18)), keep_edges=('right',)), 'right', 0.08)),
        ('reed-near', 'reed-near.jpg', 640, 0.5, False, 1.0, lambda im: tight_crop(cyanotype_matte(im, (0.04, 0.02, 0.96, 0.87), fg_tint=(136, 168, 160)), pad=6)),
        ('reed-far', 'reed-far.jpg', 640, 0.5, False, 1.0, lambda im: tight_crop(cyanotype_matte(im, (0.02, 0.01, 0.95, 0.87), fg_tint=(118, 148, 142)), pad=6)),
    ]

    for name, src_name, side, keep, plain, bright, extract_fn in specs:
        im = Image.open(SRC / src_name)
        rgba = extract_fn(im)
        rgba.thumbnail((side, side), Image.LANCZOS)
        grain = 2.0 if plain else 2.8
        if name == 'paper':
            grain = 2.4
        elif name in ('reed-near', 'reed-far'):
            grain = 1.2
        rgba = grade_and_grain(rgba, name, keep=keep, plain=plain, bright=bright, grain=grain)
        out_path = OUT / f'{name}.webp'
        rgba.save(out_path, format='WEBP', quality=93, method=6)
        w, h = rgba.size
        print(f'{name:14s} -> {w:4d}x{h:<4d} (ar={w/h:.4f})  {out_path.stat().st_size//1024:3d} KB')


def process_coffee(im: Image.Image) -> Image.Image:
    """Protect the entire glass interior (including dark espresso swirls) from black flood-fill."""
    rgb = im.convert('RGB')
    w, h = rgb.size
    rgba = flood_alpha(rgb, 'black', thresh=36, feather=18)
    px = rgba.load()
    # Keep dark interior of the glass tumbler completely opaque (measured from coffee.jpg)
    # Tapered glass bounds: top y=0.382 (x=0.348..0.652), bottom y=0.818 (x=0.388..0.614)
    a_fill = rgba.split()[3]
    fd = ImageDraw.Draw(a_fill)
    fd.polygon([
        (int(w * 0.352), int(h * 0.395)),
        (int(w * 0.648), int(h * 0.395)),
        (int(w * 0.608), int(h * 0.812)),
        (int(w * 0.392), int(h * 0.812)),
    ], fill=255)
    rgba.putalpha(a_fill)
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            if y > int(h * 0.83) or (x > int(w * 0.72) and y > int(h * 0.30)):
                r, g, b, a = px[x, y]
                px[x, y] = (r, g, b, 0)
    return tight_crop(drop_specks(rgba))


def process_hat(im: Image.Image) -> Image.Image:
    rgb = im.convert('RGB')
    w, h = rgb.size
    # Erase the tiny beige paper label hanging off the chinstrap (x: 47%–53%, y: 52.5%–60%)
    d = ImageDraw.Draw(rgb)
    d.rectangle([int(w * 0.48), int(h * 0.525), int(w * 0.52), int(h * 0.60)], fill=(255, 255, 255))
    # Flood-fill outer white backdrop and mannequin head/neck
    rgba = flood_alpha(rgb, 'white', thresh=40, feather=20, sat_max=20, extra_seeds=[(0.5, 0.56), (0.4, 0.72), (0.6, 0.50)])
    # Clear lower mannequin torso/neck well below the curved brim (keep chinstrap and left/right crepe ribbons)
    px = rgba.load()
    for y in range(int(h * 0.535), h):
        for x in range(int(w * 0.25), int(w * 0.78)):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 0)
    # Remove trapped pure-white studio backdrop under the brim & inside sheer crepe ribbons
    for y in range(int(h * 0.36), h):
        for x in range(w):
            in_under_brim = int(h * 0.41) <= y <= int(h * 0.54) and int(w * 0.30) <= x <= int(w * 0.68)
            in_left_ribbon = x <= int(w * 0.24) and y >= int(h * 0.45)
            in_right_ribbon = x >= int(w * 0.80) and y >= int(h * 0.36)
            if not (in_under_brim or in_left_ribbon or in_right_ribbon):
                continue
            r, g, b, a = px[x, y]
            if a == 0 or sat_px(r, g, b) > 35:
                continue
            lum = luma_px(r, g, b)
            if lum > 110:
                af = clamp((205.0 - lum) / 95.0)
                if in_under_brim and lum > 140:
                    af = 0.0
                px[x, y] = (int(r * 0.45), int(g * 0.45), int(b * 0.45), int(a * af))
    return tight_crop(drop_specks(rgba), pad=8)


if __name__ == '__main__':
    build_all()
