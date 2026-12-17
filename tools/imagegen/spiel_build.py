"""Spielgrafik „Handgezeichnet neu“: Teile-Bögen freistellen, zerlegen und als WebP nach public/art/h2/ legen.

  python3 tools/imagegen/spiel_build.py

Quellen: out/raw/spiel/<figur>-teile.png (spielgrafik.mjs) und die Pilot-Figuren out/raw/pilot/h2/ (pilot.mjs Stufe 4/5).
Ergebnis: public/art/h2/<figur>-<teil>.webp, Hintergründe und rig.json mit Größe und Gelenk-Vorschlag (oben/unten) je Teil.
Die Gelenke selbst rechnet src/pixel/hd/rig.js aus diesen Maßen. Teile-Namen: L/R = links/rechts im Bild.
Braucht Pillow, numpy und opencv-python-headless (nur am Rechner, nicht im Spiel).
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pilot_build import components, despill, tighten, ends, alpha_of  # noqa: E402
import rig_fit  # noqa: E402
import math  # noqa: E402

RAW = os.path.join(HERE, 'out', 'raw')
DST = os.path.join(HERE, '..', '..', 'public', 'art', 'h2')
# Einzelteile werden im Spiel nicht mehr genutzt (Ganzfiguren, figur_build.py); sie bleiben als Material in out/teile/
TEILE = os.path.join(HERE, 'out', 'teile')
SCALE = 0.2   # 2K-Bogen -> Figur ca. 350 px hoch: scharf bis etwa 6-fache Spielpixel
Q = 82
SKIP = '_'    # Fläche verwerfen (doppelte Teile)

# Spiel-ID -> (Quelle, Reihenfolge der Flächen im Bogen, Scan von oben links)
FIGS = {
    'shieldbearer': ('pilot/h2/bollwerk', ['kopf', 'armR', 'torso', 'armL', 'schild', 'beinR', 'beinL', 'waffe']),
    'colossus': ('pilot/h2/koloss', ['waffe', 'schild', 'kopf', 'torso', 'armL', 'armR', 'beinR', 'beinL']),
    'trapper': ('pilot/h2/fallensteller', ['kopf', 'waffe', 'torso', 'armL', 'armR', 'beinL', 'beinR', 'falle']),
    'varok': ('pilot/h2/varok', ['banner', 'torso', 'kopf', 'armR', 'armL', 'waffe', 'beinR', 'beinL']),
    'vanguard': ('spiel/vanguard', ['kopf', 'waffe', 'torso', 'armL', 'armR', 'beinR', 'beinL']),
    'grenadier': ('spiel/grenadier', ['kopf', 'torso', 'armR', 'armL', 'waffe', 'beinR', 'beinL', 'granate']),
    'fieldmedic': ('spiel/fieldmedic', ['kopf', 'armL', 'torso', 'armR', 'beinL', 'beinR', 'medkit', 'waffe']),
    'dronedoc': ('spiel/dronedoc', ['kopf', 'drohne', 'torso', 'waffe', 'armL', 'armR', 'beinL', 'beinR']),
    'marksman': ('spiel/marksman', ['kopf', 'waffe', 'torso', 'armL', 'armR', 'beinL', 'beinR']),
    'scout': ('spiel/scout', ['kopf', 'torso', 'waffe', 'armL', 'armR', 'beinL', 'beinR']),
    'jetpack': ('spiel/jetpack', ['kopf', 'waffe', 'torso', 'armL', 'armR', 'beinL', 'beinR']),
    'turret': ('spiel/turret', ['kopf', 'armL', 'armR', 'torso', 'waffe', 'beinL', 'geschuetz', 'beinR']),
    'saboteur': ('spiel/saboteur', ['kopf', 'sender', 'waffe', 'torso', 'armL', 'armR', 'beinL', 'beinR']),
    'scrapbot': ('spiel/scrapbot', ['torso', 'kopf', 'armR', 'armL', SKIP, 'beinR', 'beinL']),
    'scrapGunner': ('spiel/scrapGunner', ['torso', 'waffe', 'kopf', 'armR', 'armL', 'beinR', 'beinL']),
    'raiderGrunt': ('spiel/raiderGrunt', ['waffe', 'kopf', 'pistole', 'torso', 'armR', 'armL', 'beinR', 'beinL']),
    'raiderHeavy': ('spiel/raiderHeavy', ['torso', 'kopf', 'waffe', 'armR', 'armL', 'beinR', 'beinL']),
}
BGS = {'rostwueste': 'pilot/h2/bg-rostwueste', 'weltraum': 'pilot/h2/bg-weltraum'}


def figure(fid, src, names, meta):
    im, a, lab, st, cen, comps = components(os.path.join(RAW, f'{src}-teile.png'))
    assert len(comps) == len(names), f'{fid}: {len(comps)} Teile gefunden, erwartet {len(names)}'
    out = meta.setdefault(fid, {})
    full = {}
    for i, pn in zip(comps, names):
        if pn == SKIP:
            continue
        x, y, w, h, _ = st[i]
        full[pn] = (im[y:y + h, x:x + w].copy(), np.where(lab[y:y + h, x:x + w] == i, a[y:y + h, x:x + w], 0).astype(np.uint8))
        sel = cv2.dilate((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        al = np.where(sel, a[y:y + h, x:x + w], 0).astype(np.uint8)
        rgb = despill(im[y:y + h, x:x + w], al)
        img = Image.fromarray(np.dstack([rgb, tighten(al)]), 'RGBA')
        img = img.resize((max(1, round(w * SCALE)), max(1, round(h * SCALE))), Image.LANCZOS)
        img.save(os.path.join(TEILE, f'{fid}-{pn}.webp'), 'WEBP', quality=Q)
        top, bot = ends(al > 128)
        out[pn] = {'w': img.width, 'h': img.height, 'oben': [round(top[0] * SCALE), round(top[1] * SCALE)], 'unten': [round(bot[0] * SCALE), round(bot[1] * SCALE)],
                   'rows': profile(al > 128)}
    g2 = os.path.join(RAW, f'{src}-ganz2.png')
    ganz = np.array(Image.open(g2 if os.path.exists(g2) else os.path.join(RAW, f'{src}-ganz.png')).convert('RGB'))
    out['_rig'] = build_rig(full, ganz)


def build_rig(full, ganz):
    """Beide Suchverfahren (nur Farbe / Farbe mit Kanten) probieren, die Ruhepose nehmen, die dem ganzen Bild näher kommt."""
    best = None
    for edges in (False, True):
        rig_fit.EDGES = edges
        rig, err = build_rig_once(full, ganz)
        if best is None or err < best[1]:
            best = (rig, err)
    best[0]['fehler'] = round(best[1], 1)
    return best[0]


def build_rig_once(full, ganz):
    """Gelenke aus dem ganzen Bild (rig_fit): je Teil Elternteil, Drehpunkt, Befestigung, Ruhe-Drehung, Reihenfolge.
    Alle Längen in Bildpunkten der gespeicherten Teile (Maßstab SCALE)."""
    fr = rig_fit.fit(full, ganz)
    sc = fr['_scale']
    ga = alpha_of(ganz)
    names = list(full)
    T = fr['torso']['A']
    cx = (T @ np.array([full['torso'][1].shape[1] / 2, 0, 1]))[0]
    # schlecht sitzende Gliedmaßen: Lage vom Gegenstück spiegeln
    bad = [n for n in rig_fit.LIMBS if n in full and rig_fit.inside(full, fr, ga, n) < 0.85]
    for n in bad:
        mate = {'armL': 'armR', 'armR': 'armL', 'beinL': 'beinR', 'beinR': 'beinL'}[n]
        h = full[n][1].shape[0]
        cap = fr[n]['cap']
        if mate in full and mate not in bad:
            mc = fr[mate]['A'] @ np.array([*fr[mate]['cap'], 1])
            pos = np.array([2 * cx - mc[0], mc[1]])
        else:
            tb = T @ np.array([full['torso'][1].shape[1] * (0.25 if n.endswith('L') else 0.75), full['torso'][1].shape[0] * (0.2 if n.startswith('arm') else 0.85), 1])
            pos = tb[:2]
        A = np.array([[sc, 0, 0], [0, sc, 0], [0, 0, 1.0]])
        q = A @ np.array([cap[0], cap[1], 1])
        A[0, 2], A[1, 2] = pos[0] - q[0], pos[1] - q[1]
        fr[n]['A'] = A
    # Beine müssen am Becken hängen: Hüftkugel nicht unterhalb der Torso-Unterkante
    th, tw = full['torso'][1].shape
    bottom = (T @ np.array([tw / 2, th * 0.9, 1]))[1]
    for n in ('beinL', 'beinR'):
        if n in full:
            gc = fr[n]['A'] @ np.array([*fr[n]['cap'], 1])
            if gc[1] > bottom:
                fr[n]['A'][1, 2] -= gc[1] - bottom
    order = rig_fit.order(full, fr, ganz, names)
    err = rig_fit.composite_error(full, fr, order, ganz)
    hand = {a: fr[a]['A'] @ np.array([*fr[a]['tip'], 1]) for a in ('armL', 'armR') if a in full}
    inv = {n: np.linalg.inv(fr[n]['A']) for n in names}

    def nearest_arm(n):
        """Arm, dessen Hand dem Teil am nächsten ist; """
        rgb, al = full[n]
        c = fr[n]['A'] @ np.array([al.shape[1] / 2, al.shape[0] / 2, 1])
        d = {a: np.hypot(*(hand[a][:2] - c[:2])) for a in hand}
        return min(d, key=d.get)

    gun = nearest_arm('waffe') if 'waffe' in full else 'armR'
    rig = {'gun': gun, 'off': 'armL' if gun == 'armR' else 'armR', 'order': order, 'bad': bad, 'parts': {}}
    for n in names:
        rgb, al = full[n]
        h, w = al.shape
        if n == 'torso':
            parent, pv = None, np.array([w / 2, h * 0.9])
        elif n in rig_fit.LIMBS:
            parent, pv = 'torso', np.array(fr[n]['cap'])
        elif n == 'kopf':
            parent, pv = 'torso', np.array([w / 2, h * 0.85])
        elif n in ('waffe', 'schild', 'falle', 'granate', 'medkit', 'sender', 'pistole'):
            parent = gun if n == 'waffe' else nearest_arm(n)
            if n != 'waffe' and parent == gun and 'waffe' in full:
                parent = rig['off']
            hp = inv[n] @ hand[parent]
            pv = np.array([min(max(hp[0], 0), w), min(max(hp[1], 0), h)])
        else:
            parent, pv = 'torso', np.array([w / 2, h / 2])
        A = fr[n]['A']
        if parent:
            rel = inv[parent] @ A
            at = rel @ np.array([pv[0], pv[1], 1])
            r0 = math.degrees(math.atan2(rel[1, 0], rel[0, 0]))
        else:
            at, r0 = None, 0.0
        rig.setdefault('_parents', {})[n] = parent
        rig['parts'][n] = {'parent': parent, 'pivot': [round(float(v) * SCALE, 1) for v in pv],
                           'at': None if at is None else [round(float(at[0]) * SCALE, 1), round(float(at[1]) * SCALE, 1)],
                           'r0': round(r0, 1), 'z': order.index(n)}
    order = rig_fit.unhide_held(full, fr, rig_fit.place_held(order, rig.pop('_parents')), ganz.shape)
    rig['order'] = order
    for n in names:
        rig['parts'][n]['z'] = order.index(n)
    # Fußlinie und Höhe in Bildpunkten der Teile, gemessen vom Drehpunkt des Torsos
    foot = max((fr[n]['A'] @ np.array([x, full[n][1].shape[0] * 0.97, 1]))[1] for n in ('beinL', 'beinR') if n in full for x in (0, full[n][1].shape[1] / 2, full[n][1].shape[1]))
    ys = [foot]
    tp = T @ np.array([*np.array(rig['parts']['torso']['pivot']) / SCALE, 1])
    kt = fr['kopf']['A'] @ np.array([full['kopf'][1].shape[1] / 2, 0, 1])
    rig['hip'] = round(float((max(ys) - tp[1]) / sc * SCALE), 1)
    rig['height'] = round(float((max(ys) - kt[1]) / sc * SCALE), 1)
    return rig, err


def sockets(rgba):
    """Öffnungen im Torso finden (dunkle Flächen = Kragen und Schulterpfannen), in Bildpunkten des Teils.
    neck: oberste Öffnung in der Mitte; schulterL/R: große Öffnung im oberen Bereich am linken/rechten Rand."""
    a = rgba[..., 3] > 128
    h, w = a.shape
    lum = rgba[..., :3].astype(np.int32).mean(2)
    dark = cv2.morphologyEx(((lum < 38) & a).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    k, lab, st, cen = cv2.connectedComponentsWithStats(dark)
    blobs = [(st[j], cen[j]) for j in range(1, k) if st[j][4] > a.sum() * 0.01]
    res = {}
    top = [b for b in blobs if b[0][1] < h * 0.12 and w * 0.25 < b[1][0] < w * 0.8 and b[0][2] > w * 0.15]
    if top:
        (x, y, ww, hh, _), c = min(top, key=lambda b: b[0][1])
        res['neck'] = [round(float(c[0])), round(float(y + hh * 0.6))]
    for side, test in (('schulterL', lambda c: c[0] < w * 0.42), ('schulterR', lambda c: c[0] > w * 0.58)):
        cand = [b for b in blobs if test(b[1]) and h * 0.08 < b[1][1] < h * 0.45 and b[0][3] > h * 0.12 and b[0][3] >= b[0][2] * 0.9 and b[0][2] < w * 0.4]
        if cand:
            (x, y, ww, hh, _), c = max(cand, key=lambda b: b[0][4])
            res[side] = [round(float(c[0])), round(float(c[1]))]
    return res


def profile(mask, n=20):
    """Umriss grob: für n Zeilen (Anteil der Höhe) linker und rechter Rand als Anteil der Breite, -1 = leer."""
    h, w = mask.shape
    rows = []
    for k in range(n):
        y = min(h - 1, int((k + 0.5) * h / n))
        xs = np.nonzero(mask[y])[0]
        rows.append([round(xs.min() / w, 3), round(xs.max() / w, 3)] if len(xs) else [-1, -1])
    return rows


def main():
    os.makedirs(DST, exist_ok=True)
    os.makedirs(TEILE, exist_ok=True)
    meta = {'_scale': SCALE}
    for fid, (src, names) in FIGS.items():
        figure(fid, src, names, meta)
    # Falle: drei Zustände (zu, offen, geschnappt), von links nach rechts
    im, a, lab, st, cen, comps = components(os.path.join(RAW, 'spiel', 'falle.png'))
    comps = sorted(comps, key=lambda i: st[i][0])
    assert len(comps) == 3, f'falle: {len(comps)} Teile'
    meta['_falle'] = {}
    for i, pn in zip(comps, ['zu', 'offen', 'geschnappt']):
        x, y, w, h, _ = st[i]
        al = np.where(lab[y:y + h, x:x + w] == i, a[y:y + h, x:x + w], 0).astype(np.uint8)
        img = Image.fromarray(np.dstack([despill(im[y:y + h, x:x + w], al), tighten(al)]), 'RGBA')
        img = img.resize((round(w * SCALE * 0.6), round(h * SCALE * 0.6)), Image.LANCZOS)
        img.save(os.path.join(DST, f'falle-{pn}.webp'), 'WEBP', quality=Q)
        meta['_falle'][pn] = {'w': img.width, 'h': img.height}
    for name, src in BGS.items():
        img = Image.open(os.path.join(RAW, f'{src}.png')).convert('RGB')
        img.resize((1280, round(1280 * img.height / img.width)), Image.LANCZOS).save(os.path.join(DST, f'bg-{name}.webp'), 'WEBP', quality=78)
    with open(os.path.join(TEILE, 'rig.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    total = sum(os.path.getsize(os.path.join(DST, n)) for n in os.listdir(DST))
    print(f'{len(os.listdir(DST))} Dateien, {total // 1024} KB')


if __name__ == '__main__':
    main()
