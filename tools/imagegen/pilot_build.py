"""Grafik-Pilot: Rohbilder aus out/raw/pilot/ freistellen, zerlegen und als WebP nach public/pilot/art/ legen.

  python3 tools/imagegen/pilot_build.py

Variante A: Teile-Bögen (<figur>-teile.png) werden in Einzelteile zerlegt (zusammenhängende Flächen auf Magenta),
  in fester Reihenfolge benannt (TEILE unten; L/R = links/rechts im Bild) und mit Gelenkpunkt-Vorschlag in art/rig.json geschrieben.
  Die Feinabstimmung der Gelenke steht in public/pilot/pilot.js (RIGS).
Variante B: Sprite-Bögen (<figur>-frames.png, 4x2) werden zerschnitten, auf eine gemeinsame Fußlinie und Mitte
  ausgerichtet und als ein Streifen je Figur gespeichert.
Braucht Pillow, numpy und opencv-python-headless (nur am Rechner, nicht im Spiel).
"""
import json, os
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'out', 'raw', 'pilot')
DST = os.path.join(HERE, '..', '..', 'public', 'pilot', 'art')
PART_SCALE = 0.4     # 2K-Bogen -> Figur ca. 700 px hoch (scharf auf Retina-Handys)
FRAME_SCALE = 0.5
# Pixel-Art: Figur ca. 160 Pixel hoch (2K-Bogen -> etwa 1/12), Hintergrund 480 Pixel breit
PIXEL_SCALE = 0.081
SETS = ['hand', 'pixel']
# Stufe 4/5: komplett neu gezeichnete Sätze (h2 = handgezeichnet, p2 = echte Pixel-Art). Reihenfolge der Flächen je Bogen.
FRESH = {
    'h2': {
        'bollwerk': ['kopf', 'armR', 'torso', 'armL', 'schild', 'beinR', 'beinL', 'waffe'],
        'koloss': ['waffe', 'schild', 'kopf', 'torso', 'armL', 'armR', 'beinR', 'beinL'],
        'fallensteller': ['kopf', 'waffe', 'torso', 'armL', 'armR', 'beinL', 'beinR', 'falle'],
        'varok': ['banner', 'torso', 'kopf', 'armR', 'armL', 'waffe', 'beinR', 'beinL'],
    },
    'p2': {
        'bollwerk': ['kopf', 'schild', 'torso', 'armR', 'armL', 'beinL', 'beinR', 'waffe'],
        'koloss': ['kopf', 'torso', 'armR', 'armL', 'schild', 'beinL', 'beinR', 'waffe'],
        'fallensteller': ['kopf', 'torso', 'armL', 'waffe', 'armR', 'beinR', 'beinL', 'falle'],
        'varok': ['torso', 'banner', 'kopf', 'armL', 'waffe', 'armR', 'beinR', 'beinL'],
    },
}
SHIPS = ['eskorte', 'kreuzer', 'raider', 'station']  # Quadranten oben links, oben rechts, unten links, unten rechts
Q = 84

# Reihenfolge der Flächen im Bogen (Scan von oben links), gesehen am Bogen vom 2026-12-16.
TEILE = {
    'bollwerk': ['kopf', 'torso', 'armL', 'armR', 'schild', 'beinL', 'beinR', 'waffe'],
    'koloss': ['kopf', 'torso', 'armL', 'armR', 'beinL', 'beinR', 'schild', 'waffe'],
    'fallensteller': ['kopf', 'waffe', 'torso', 'armL', 'armR', 'falle', 'beinL', 'beinR'],
    'varok': ['banner', 'kopf', 'torso', 'armR', 'armL', 'waffe', 'beinR', 'beinL'],
    'schiff': ['gondelHinten', 'rumpf', 'gondelVorn', 'tuer', 'turm'],
}


def alpha_of(rgb):
    r, g, b = [rgb[..., i].astype(np.int32) for i in range(3)]
    d = (255 - r) + g + (255 - b)
    return np.clip((d - 60) * 255 // 80, 0, 255).astype(np.uint8)


def despill(rgb, a):
    """Magenta-Saum entfernen: in einem schmalen Band am Rand den Magenta-Anteil (min(R,B) - G) abziehen.
    Rote Leuchtstreifen bleiben (dort ist B klein), nur Lila/Pink am Umriss verschwindet."""
    out = rgb.astype(np.int32)
    band = cv2.erode((a > 8).astype(np.uint8), np.ones((9, 9), np.uint8)) == 0
    r, g, b = out[..., 0], out[..., 1], out[..., 2]
    m = np.clip(np.minimum(r, b) - g, 0, 255)
    k = np.where(band, 1.0, 0.35)
    out[..., 0] = r - (m * k).astype(np.int32)
    out[..., 2] = b - (m * k).astype(np.int32)
    return out.clip(0, 255).astype(np.uint8)


def tighten(a):
    """Alpha um 1 px schrumpfen und weich auslaufen lassen (Restsaum weg)."""
    e = cv2.erode(a, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(e, (3, 3), 0)


def save(rgba, name, scale):
    img = Image.fromarray(rgba, 'RGBA')
    img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
    img.save(os.path.join(DST, name + '.webp'), 'WEBP', quality=Q)
    return img.size


def ends(mask):
    """Mittelpunkt des obersten und untersten Zehntels einer Fläche (Gelenkvorschlag)."""
    ys, xs = np.nonzero(mask)
    h = ys.max() - ys.min() + 1
    top = ys < ys.min() + h * 0.12
    bot = ys > ys.max() - h * 0.12
    return [float(xs[top].mean()), float(ys.min())], [float(xs[bot].mean()), float(ys.max())]


def components(path):
    im = np.array(Image.open(path).convert('RGB'))
    a = alpha_of(im)
    m = cv2.morphologyEx((a > 128).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    k, lab, st, cen = cv2.connectedComponentsWithStats(m)
    comps = [i for i in range(1, k) if st[i][4] >= 20000]
    return im, a, lab, st, cen, comps


def parts(name, rig):
    im, a, lab, st, cen, comps = components(os.path.join(RAW, f'{name}-teile.png'))
    names = TEILE[name]
    assert len(comps) == len(names), f'{name}: {len(comps)} Teile gefunden, erwartet {len(names)}'
    rig[name] = {}
    for i, pn in zip(comps, names):
        x, y, w, h, _ = st[i]
        sel = cv2.dilate((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        al = tighten(np.where(sel, a[y:y + h, x:x + w], 0).astype(np.uint8))
        rgb = despill(im[y:y + h, x:x + w], al)
        size = save(np.dstack([rgb, al]), f'{name}-{pn}', PART_SCALE)
        top, bot = ends(al > 128)
        s = size[0] / w
        rig[name][pn] = {'w': size[0], 'h': size[1], 'oben': [round(top[0] * s), round(top[1] * s)], 'unten': [round(bot[0] * s), round(bot[1] * s)]}


def restyled(set_, name, rig):
    """Umgezeichneter Teile-Bogen (Stufe 3): Teile über die Lage im Original-Bogen zuordnen, damit dieselben
    Gelenke passen. Pixel-Art wird auf ein echtes Raster verkleinert und auf eine feste Palette gebracht."""
    _, _, _, st0, cen0, comps0 = components(os.path.join(RAW, f'{name}-teile.png'))
    im, a, lab, st, cen, comps = components(os.path.join(RAW, set_, f'{name}-teile.png'))
    comps = sorted(comps, key=lambda i: -st[i][4])[:len(comps0)]
    out = rig.setdefault('_sets', {}).setdefault(set_, {}).setdefault(name, {})
    used = set()
    for i0, pn in zip(comps0, TEILE[name]):
        i = min((c for c in comps if c not in used), key=lambda c: np.hypot(*(cen[c] - cen0[i0])))
        used.add(i)
        x, y, w, h, _ = st[i]
        sel = cv2.dilate((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        al = np.where(sel, a[y:y + h, x:x + w], 0).astype(np.uint8)
        rgb = despill(im[y:y + h, x:x + w], al)
        # Größe im gemeinsamen Maßstab (wie die Original-Teile), so passt das Rig
        out[pn] = {'w': round(w * PART_SCALE), 'h': round(h * PART_SCALE)}
        if set_ == 'pixel':
            pix(np.dstack([rgb, al]), f'pixel-{name}-{pn}', PIXEL_SCALE)
        else:
            save(np.dstack([rgb, tighten(al)]), f'{set_}-{name}-{pn}', PART_SCALE)


def pix(rgba, name, scale, colors=28):
    """Echte Pixel-Art aus dem umgezeichneten Teil: nachschärfen, verkleinern, harte Alphakante,
    feste Palette ohne Dithering, dunkle Innenkontur am Rand, verlustfrei gespeichert."""
    from PIL import ImageFilter
    img = Image.fromarray(rgba, 'RGBA')
    rgb = img.convert('RGB').filter(ImageFilter.UnsharpMask(radius=3, percent=140, threshold=2))
    w, h = max(1, round(img.width * scale)), max(1, round(img.height * scale))
    small = np.array(rgb.resize((w, h), Image.LANCZOS))
    alpha = np.array(img.getchannel('A').resize((w, h), Image.BOX))
    alpha = np.where(alpha > 128, 255, 0).astype(np.uint8)
    q = np.array(Image.fromarray(small, 'RGB').quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')).astype(np.int32)
    # Kontur: Randpixel der Fläche dunkel und leicht bläulich (wie handgesetzte Pixel-Umrisse)
    edge = (alpha > 0) & (cv2.erode(alpha, np.ones((3, 3), np.uint8)) == 0)
    q[edge] = (q[edge] * np.array([0.35, 0.35, 0.45])).astype(np.int32) + np.array([10, 8, 14])
    Image.fromarray(np.dstack([q.clip(0, 255).astype(np.uint8), alpha]), 'RGBA').save(os.path.join(DST, name + '.webp'), 'WEBP', lossless=True)


def grid_of(rgb):
    """Pixelraster einer KI-Pixel-Art erkennen: Periode und Versatz der Kanten (None, wenn kein klares Raster)."""
    g = rgb.mean(axis=2)
    out = []
    for axis in (1, 0):
        d = np.abs(np.diff(g, axis=axis)).sum(axis=1 - axis)
        best = None
        for p in range(8, 24):
            e = np.array([d[i::p].sum() for i in range(p)])
            score = e.max() / e.mean()
            if best is None or score > best[0]:
                best = (score, p, int(e.argmax()))
        out.append(best)
    (sx, px, ox), (sy, py, oy) = out
    if min(sx, sy) < 1.8 or abs(px - py) > 1:
        return None
    return px, ox + 1, oy + 1


def grid_sample(rgba, grid, x0=0, y0=0):
    """Je Rasterzelle die Mitte nehmen: ergibt die echte, kleine Pixel-Art."""
    p, ox, oy = grid
    h, w = rgba.shape[:2]
    xs = np.arange((ox - x0) % p + p // 2, w, p)
    ys = np.arange((oy - y0) % p + p // 2, h, p)
    return rgba[ys][:, xs]


def save_pix(rgba, name, grid, x0, y0, scale):
    if grid:
        small = grid_sample(rgba, grid, x0, y0).copy()
        small[..., 3] = np.where(small[..., 3] > 128, 255, 0)
        Image.fromarray(small, 'RGBA').save(os.path.join(DST, name + '.webp'), 'WEBP', lossless=True)
    else:
        pix(rgba, name, scale, colors=24)


def fresh(set_, name, rig):
    """Neu gezeichneter Teile-Bogen: Teile nach FRESH benennen, Gelenk-Vorschläge (oben/unten) im Maßstab 0,4."""
    path = os.path.join(RAW, set_, f'{name}-teile.png')
    im, a, lab, st, cen, comps = components(path)
    names = FRESH[set_][name]
    assert len(comps) == len(names), f'{set_}/{name}: {len(comps)} Teile, erwartet {len(names)}'
    grid = grid_of(im) if set_ == 'p2' else None
    out = rig.setdefault('_fresh', {}).setdefault(set_, {}).setdefault(name, {})
    for i, pn in zip(comps, names):
        x, y, w, h, _ = st[i]
        sel = cv2.dilate((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        al = np.where(sel, a[y:y + h, x:x + w], 0).astype(np.uint8)
        rgb = despill(im[y:y + h, x:x + w], al)
        top, bot = ends(al > 128)
        s_ = PART_SCALE
        out[pn] = {'w': round(w * s_), 'h': round(h * s_), 'oben': [round(top[0] * s_), round(top[1] * s_)], 'unten': [round(bot[0] * s_), round(bot[1] * s_)]}
        if set_ == 'p2':
            save_pix(np.dstack([rgb, al]), f'p2-{name}-{pn}', grid, x, y, 1 / 16)
        else:
            save(np.dstack([rgb, tighten(al)]), f'h2-{name}-{pn}', PART_SCALE)
    out['_grid'] = grid[0] if grid else 16


def ships(set_, rig):
    """Schiffsbogen (4 Quadranten) zerlegen. Größe im Maßstab 0,5."""
    im, a, lab, st, cen, comps = components(os.path.join(RAW, set_, 'schiffe.png'))
    H, W = im.shape[:2]
    comps = sorted(comps, key=lambda i: -st[i][4])[:4]
    grid = grid_of(im) if set_ == 'p2' else None
    out = rig.setdefault('_ships', {}).setdefault(set_, {})
    for i in comps:
        q = (1 if cen[i][0] > W / 2 else 0) + (2 if cen[i][1] > H / 2 else 0)
        nm = SHIPS[q]
        x, y, w, h, _ = st[i]
        sel = cv2.dilate((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        al = np.where(sel, a[y:y + h, x:x + w], 0).astype(np.uint8)
        rgb = despill(im[y:y + h, x:x + w], al)
        out[nm] = {'w': round(w * 0.5), 'h': round(h * 0.5)}
        if set_ == 'p2':
            save_pix(np.dstack([rgb, al]), f'p2-schiff-{nm}', grid, x, y, 1 / 16)
        else:
            save(np.dstack([rgb, tighten(al)]), f'h2-schiff-{nm}', 0.5)


def fresh_bg(set_, name):
    img = Image.open(os.path.join(RAW, set_, f'{name}.png')).convert('RGB')
    if set_ == 'p2':
        arr = np.array(img)
        grid = grid_of(arr)
        if grid:
            small = grid_sample(np.dstack([arr, np.full(arr.shape[:2], 255, np.uint8)]), grid)[..., :3]
            Image.fromarray(small, 'RGB').save(os.path.join(DST, f'p2-{name}.webp'), 'WEBP', lossless=True)
            return
        img.resize((320, round(320 * img.height / img.width)), Image.BOX).save(os.path.join(DST, f'p2-{name}.webp'), 'WEBP', lossless=True)
    else:
        img.resize((1600, round(1600 * img.height / img.width)), Image.LANCZOS).save(os.path.join(DST, f'h2-{name}.webp'), 'WEBP', quality=80)


def frames(name, rig):
    im = np.array(Image.open(os.path.join(RAW, f'{name}-frames.png')).convert('RGB'))
    H, W = im.shape[:2]
    cw, ch = W // 4, H // 2
    cells = []
    for r in range(2):
        for c in range(4):
            cell = im[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            a = tighten(alpha_of(cell))
            # Ränder der Zelle abschneiden, falls Nachbarbilder hineinragen
            a[:, :6] = 0; a[:, -6:] = 0; a[:6, :] = 0; a[-6:, :] = 0
            ys, xs = np.nonzero(a > 128)
            cells.append((despill(cell, a), a, xs.mean() if len(xs) else cw / 2, ys.max() if len(ys) else ch - 1))
    # gemeinsame Fußlinie und Mitte: jede Zelle so verschieben, dass Schwerpunkt-x und unterste Zeile gleich sind
    out = np.zeros((ch, cw * 8, 4), np.uint8)
    for i, (rgb, a, cx, by) in enumerate(cells):
        dx, dy = int(round(cw / 2 - cx)), int(round(ch - 12 - by))
        M = np.float32([[1, 0, dx], [0, 1, dy]])
        rgba = np.dstack([rgb, a])
        out[:, i * cw:(i + 1) * cw] = cv2.warpAffine(rgba, M, (cw, ch), borderValue=(0, 0, 0, 0))
    size = save(out, f'{name}-frames', FRAME_SCALE)
    ys = np.nonzero(out[..., 3].max(axis=1) > 128)[0]
    # Fußlinie (unten) und Figurenhöhe in Bildpunkten des gespeicherten Streifens
    rig.setdefault('_frames', {})[name] = {'w': size[0] // 8, 'h': size[1], 'n': 8,
                                          'fuss': round((ch - 12) * FRAME_SCALE), 'figH': round((ch - 12 - ys.min()) * FRAME_SCALE)}


def main():
    os.makedirs(DST, exist_ok=True)
    rig = {}
    for n in TEILE:
        parts(n, rig)
        frames(n, rig)
    for n in ['bollwerk', 'koloss', 'fallensteller', 'varok', 'schiff']:
        im = np.array(Image.open(os.path.join(RAW, f'{n}-ganz.png')).convert('RGB'))
        a = tighten(alpha_of(im))
        ys, xs = np.nonzero(a > 128)
        crop = np.dstack([despill(im, a), a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        size = save(crop, f'{n}-ganz', PART_SCALE)
        rig.setdefault('_ganz', {})[n] = {'w': size[0], 'h': size[1]}
    for set_ in SETS:
        for n in TEILE:
            if os.path.exists(os.path.join(RAW, set_, f'{n}-teile.png')):
                restyled(set_, n, rig)
    for set_, chars in FRESH.items():
        if not os.path.isdir(os.path.join(RAW, set_)):
            continue
        for n in chars:
            fresh(set_, n, rig)
        ships(set_, rig)
        for b in ['bg-rostwueste', 'bg-weltraum']:
            fresh_bg(set_, b)
    hb = Image.open(os.path.join(RAW, 'hand', 'bg-rostwueste.png')).convert('RGB')
    hb.resize((1600, round(1600 * hb.height / hb.width)), Image.LANCZOS).save(os.path.join(DST, 'hand-bg-rostwueste.webp'), 'WEBP', quality=80)
    pb = Image.open(os.path.join(RAW, 'pixel', 'bg-rostwueste.png')).convert('RGB')
    pb = pb.resize((480, round(480 * pb.height / pb.width)), Image.BOX).quantize(colors=48, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    pb.save(os.path.join(DST, 'pixel-bg-rostwueste.webp'), 'WEBP', lossless=True)
    bg = Image.open(os.path.join(RAW, 'bg-rostwueste.png')).convert('RGB')
    bg.resize((1600, round(1600 * bg.height / bg.width)), Image.LANCZOS).save(os.path.join(DST, 'bg-rostwueste.webp'), 'WEBP', quality=80)
    with open(os.path.join(DST, 'rig.json'), 'w') as f:
        json.dump(rig, f, indent=1)
    total = sum(os.path.getsize(os.path.join(DST, f)) for f in os.listdir(DST))
    print(f'{len(os.listdir(DST))} Dateien, {total / 1024:.0f} KB in public/pilot/art/')


if __name__ == '__main__':
    main()
