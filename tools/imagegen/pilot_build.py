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


def parts(name, rig):
    im = np.array(Image.open(os.path.join(RAW, f'{name}-teile.png')).convert('RGB'))
    a = alpha_of(im)
    m = cv2.morphologyEx((a > 128).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m)
    comps = [i for i in range(1, k) if st[i][4] >= 20000]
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
    bg = Image.open(os.path.join(RAW, 'bg-rostwueste.png')).convert('RGB')
    bg.resize((1600, round(1600 * bg.height / bg.width)), Image.LANCZOS).save(os.path.join(DST, 'bg-rostwueste.webp'), 'WEBP', quality=80)
    with open(os.path.join(DST, 'rig.json'), 'w') as f:
        json.dump(rig, f, indent=1)
    total = sum(os.path.getsize(os.path.join(DST, f)) for f in os.listdir(DST))
    print(f'{len(os.listdir(DST))} Dateien, {total / 1024:.0f} KB in public/pilot/art/')


if __name__ == '__main__':
    main()
