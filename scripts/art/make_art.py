"""
Offline artwork for the site. Needs: pip install numpy scipy pillow fonttools brotli

  python3 scripts/art/make_art.py            # everything
  python3 scripts/art/make_art.py cat hat    # only these sand drawings

1. src/content/glyphs.json    outlines of the two names, spelled out by the piano strings
2. public/media/sand/*.bin    each of Teha's cut-outs as 12000 grains of sand (weighted Voronoi
                              stippling). Little-endian uint16 x,y pairs, 0..65535 over the plate.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
CUT = ROOT / 'src/assets/collage'
OUT = ROOT / 'public/media/sand'
N = 12000
G = 720  # working grid

# file, how much of the plate it fills, invert?, gamma, edge weight, floor
PICS = {
    'cat': ('cat.png', .90, True, 1.9, .0, .05),
    'coffee': ('iced-coffee.png', .88, False, 1.5, .5, .04),
    'mirror': ('mirror.png', .92, False, 1.4, .5, .02),
    'book': ('open-book.png', .90, False, 1.6, .35, .03),
    'hat': ('witch-hat.png', .90, False, 1.0, .45, .10),
    'heart': ('map-heart.png', .80, True, 1.2, .6, .06),
    'building': ('building.png', .94, False, 1.4, .45, .03),
    'cassette': ('cassette.png', .92, False, 1.4, .55, .05),
    'rose': ('dried-rose.png', .94, False, 1.1, .4, .10),
}


def density(name):
    f, fill, invert, gamma, edge, floor = PICS[name]
    im = Image.open(CUT / f).convert('RGBA')
    s = G * fill / max(im.size)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    a = np.asarray(im, float) / 255
    lum, alpha = a[..., :3] @ [.299, .587, .114], a[..., 3]
    if name == 'cat':
        lum = ndi.gaussian_filter(lum, 2.3)  # melt the halftone screen
    # trim the paper border the cut-outs were scissored with
    inside = ndi.binary_erosion(alpha > .6, iterations={'cat': 11, 'mirror': 7, 'building': 5, 'rose': 6}.get(name, 3))
    # local contrast: each neighbourhood is stretched to its own light and dark
    wt = ndi.gaussian_filter(inside.astype(float), 34) + 1e-6
    mean = ndi.gaussian_filter(lum * inside, 34) / wt
    dev = np.sqrt(ndi.gaussian_filter((lum - mean) ** 2 * inside, 34) / wt) + .05
    local = (lum - mean) / dev
    lo, hi = np.percentile(lum[inside], [2, 98])
    l = np.clip(.5 * np.clip((lum - lo) / (hi - lo), 0, 1) + .5 * np.clip(.5 + local * .28, 0, 1), 0, 1)
    if name == 'rose':  # the white paper behind the petals isn't rose
        paper = ndi.binary_dilation((a[..., :3].min(-1) > .62), iterations=2)
        inside &= ~paper
        l = np.clip(.15 + (a[..., 0] - .12) * 1.25, 0, 1)
    if invert:
        l = 1 - l
    if name == 'mirror':  # the glass stays dark: only a slant of light crosses it
        h, w = l.shape
        yy, xx = np.mgrid[0:h, 0:w]
        glass = ((xx - w * .487) / (w * .300)) ** 2 + ((yy - h * .497) / (h * .312)) ** 2 < 1
        slant = np.exp(-(((xx - w * .487) + (yy - h * .5) * .55) / (w * .07)) ** 2)
        l = np.where(glass, .10 + .42 * slant, l)
    if name == 'book':  # somebody has written in it: ragged lines of a hand, page by page
        h, w = l.shape
        rng = np.random.default_rng(3)
        ink = np.zeros_like(l)
        for x0, x1 in ((.085, .455), (.545, .875)):
            for row in np.arange(.13, .87, .052):
                x, end = x0 + rng.random() * .01, x1 - rng.random() * (.16 if rng.random() < .3 else .03)
                while x < end:
                    ww = .018 + rng.random() * .05
                    xs = np.arange(int(x * w), int(min(x + ww, end) * w))
                    ys = row * h + np.sin(xs * .55 + rng.random() * 6) * 2.6 * np.sin(xs * .17 + rng.random() * 6)
                    ink[np.clip(ys.astype(int), 0, h - 1), xs] = 1
                    x += ww + .012
        l = np.clip(l * .34, 0, .4) + np.clip(ndi.gaussian_filter(ink, 1.0) * 3, 0, 1)
    g = ndi.gaussian_filter(lum, 1.1)
    e = np.hypot(ndi.sobel(g, 0), ndi.sobel(g, 1)) * ndi.binary_erosion(inside, iterations=3)
    if name == 'mirror':
        e = e * ~glass
    e = np.clip(e / np.percentile(e[inside], 98), 0, 1)
    rim = inside & ~ndi.binary_erosion(inside, iterations=2)
    d = np.clip(floor + l ** gamma + e * edge, 0, 1.4) * inside + rim * .5
    out = np.zeros((G, G))
    y, x = (G - d.shape[0]) // 2, (G - d.shape[1]) // 2
    out[y:y + d.shape[0], x:x + d.shape[1]] = d ** 2.1  # a centroidal tessellation settles at about sqrt(density)
    return out


def stipple(name):
    d = density(name)
    rng = np.random.default_rng(7)
    ys, xs = np.nonzero(d > 1e-5)
    w = d[ys, xs]
    pts = np.c_[xs, ys].astype(float) + .5
    p = pts[rng.choice(len(pts), N, p=w / w.sum())] + rng.random((N, 2)) - .5
    for _ in range(22):
        _, own = cKDTree(p).query(pts)
        m = np.bincount(own, w, N)
        ok = m > 0
        c = np.c_[np.bincount(own, w * pts[:, 0], N), np.bincount(own, w * pts[:, 1], N)]
        p[ok] = c[ok] / m[ok, None]
    # walk the grains in a serpentine so neighbours in the file are neighbours on the plate
    col = (p[:, 0] / G * 56).astype(int)
    p = p[np.lexsort((np.where(col % 2, -p[:, 1], p[:, 1]), col))]
    (np.clip(p / G, 0, 1) * 65535).astype('<u2').tofile(OUT / f'{name}.bin')
    return name


def glyphs():
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    out = {}
    for key, word, wght in (('teha', 'Teha', 640), ('nurfatihah', 'Nurfatihah', 640)):
        f = instantiateVariableFont(TTFont(ROOT / 'src/assets/fonts/imbue.woff2'), {'opsz': 10, 'wght': wght})
        gs, cmap = f.getGlyphSet(), f.getBestCmap()
        items = []
        for ch in word:
            g = cmap[ord(ch)]
            bp = BoundsPen(gs); gs[g].draw(bp)
            x0, y0, x1, y1 = bp.bounds
            sp = SVGPathPen(gs, lambda v: f'{v:.0f}')
            gs[g].draw(TransformPen(sp, (1, 0, 0, -1, -x0, 0)))  # y down, baseline at 0, left edge at 0
            items.append({'w': round(x1 - x0), 'adv': gs[g].width, 'top': round(-y1), 'd': sp.getCommands()})
        out[key] = {'word': word, 'cap': -min(i['top'] for i in items), 'glyphs': items}
    (ROOT / 'src/content/glyphs.json').write_text(json.dumps(out))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    want = [a for a in sys.argv[1:] if a in PICS] or list(PICS)
    if len(sys.argv) == 1:
        glyphs()
    with ProcessPoolExecutor() as ex:
        for n in ex.map(stipple, want):
            print('sand', n)
