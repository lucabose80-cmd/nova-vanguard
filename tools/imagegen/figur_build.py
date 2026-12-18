"""Ganzfiguren für das Spiel (Stil h2): jede Figur wird aus ihrem GANZEN KI-Bild gebaut, nicht aus Einzelteilen.

Warum: Teile-Bögen passen nie exakt zum ganzen Bild (Owner 2026-12-17: Kopf schwebt, Arm hinter dem Körper).
Das ganze Bild ist die freigegebene Zeichnung. Es wird nur an der Hüfte in drei Stücke geschnitten:
  oben   = Oberkörper mit Kopf, Armen und Waffe (unten weich ausgeblendet, deckt den Hüftansatz)
  beinL / beinR = die beiden Beine (oben etwas länger, damit beim Schwingen keine Lücke entsteht)
In der Ruhe ergeben die drei Stücke genau das ganze Bild. Bewegung: Atmen, Rückstoß, Treffer, Fallen,
Beine schwingen beim Laufen um die Hüfte. Mündung und Hand werden aus dem Umriss bestimmt.

Aufruf: python3 tools/imagegen/figur_build.py  -> public/art/h2/fig-<id>-<stück>.webp + figuren.json
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pilot_build import despill, tighten, alpha_of  # noqa: E402

RAW = os.path.join(HERE, 'out', 'raw')
DST = os.path.join(HERE, '..', '..', 'public', 'art', 'h2')
HEIGHT = 360   # Figurhöhe in Bildpunkten (scharf bis etwa 9-fache Spielpixel)
Q = 84

# Spiel-ID -> (ganzes Bild, Blickrichtung im Bild, schwebt)
FIGS = {
    'shieldbearer': ('pilot/h2/bollwerk', 1, False),
    'colossus': ('pilot/h2/koloss', 1, False),
    'trapper': ('pilot/h2/fallensteller', 1, False),
    'varok': ('pilot/h2/varok', -1, False),
    'vanguard': ('spiel/vanguard', 1, False),
    'grenadier': ('spiel/grenadier', 1, False),
    'fieldmedic': ('spiel/fieldmedic', 1, False),
    'dronedoc': ('spiel/dronedoc', 1, False),
    'marksman': ('spiel/marksman', 1, False),
    'scout': ('spiel/scout', 1, True),
    'jetpack': ('spiel/jetpack', 1, True),
    'turret': ('spiel/turret', 1, False),
    'saboteur': ('spiel/saboteur', 1, False),
    'scrapbot': ('spiel/scrapbot', -1, False),
    'scrapGunner': ('spiel/scrapGunner', -1, False),
    'raiderGrunt': ('spiel/raiderGrunt', -1, False),
    'raiderHeavy': ('spiel/raiderHeavy', -1, False),
}

# Fraktions-Varianten (fraktionen.mjs, Etappe 2): <origin>-<klasse>, nur wenn das ganze Bild vorhanden ist
CLASSES = ['vanguard', 'grenadier', 'shieldbearer', 'colossus', 'fieldmedic', 'dronedoc', 'marksman', 'scout', 'jetpack', 'trapper', 'turret', 'saboteur']
ORIGINS = ['android', 'helix', 'pirate', 'order', 'xeno', 'guild', 'militia', 'syndicate']
for _o in ORIGINS:
    for _c in CLASSES:
        if os.path.exists(os.path.join(RAW, 'fraktionen', f'{_o}-{_c}-ganz.png')):
            FIGS[f'{_o}-{_c}'] = (f'fraktionen/{_o}-{_c}', 1, _c in ('scout', 'jetpack'))

# Legion ab 0.9.166 (strenge Seitenansicht, Waffe waagerecht): out/raw/fraktionen/terran-<klasse>-ganz.png ersetzt die alten Bilder
for _c in CLASSES:
    if os.path.exists(os.path.join(RAW, 'fraktionen', f'terran-{_c}-ganz.png')):
        FIGS[_c] = (f'fraktionen/terran-{_c}', 1, _c in ('scout', 'jetpack'))

# Mündung von Hand, wo der äußerste Punkt nicht die Waffe ist (Schild ragt weiter vor): Anteil von Breite/Höhe
MUZZLE = {}
SHIELD = ('shieldbearer', 'colossus')
# Kopfoberkante von Hand, wo etwas über den Kopf ragt (Banner): Anteil der Höhe
TOP = {'varok': 0.16}


def keyed(path):
    rgb = np.array(Image.open(path).convert('RGB'))
    a = alpha_of(rgb)
    # Nur große Flächen behalten (Figur, Drohne, Geschütz), Krümel weg
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8), 8)
    big = max(st[1:, cv2.CC_STAT_AREA])
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] > big * 0.01
    m = cv2.dilate(keep[lab].astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    a = np.where(m, a, 0).astype(np.uint8)
    ys, xs = np.nonzero(a > 128)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    pad = 6
    y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
    y1, x1 = min(a.shape[0], y1 + pad), min(a.shape[1], x1 + pad)
    rgb, a = rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]
    return despill(rgb, a), tighten(a)


def runs(row):
    """Zusammenhängende Strecken (Start, Ende) einer Bool-Zeile."""
    d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))


def merged(rs, gap):
    """Strecken, die näher als gap beieinander liegen (Krallen, Zehen), zu einer Strecke verbinden."""
    out = []
    for s0, e0 in rs:
        if out and s0 - out[-1][1] < gap:
            out[-1] = (out[-1][0], e0)
        else:
            out.append((s0, e0))
    return out


def legs(m):
    """Hüfte und Beintrennung: Füße = die zwei breitesten Strecken knapp über dem Boden, dann nach oben bis zum Schritt.
    Gibt (hipY, gap[y] für die Beinzeilen) oder None zurück."""
    h, w = m.shape
    ys = np.nonzero(m.any(1))[0]
    bot = ys.max()
    feet = None
    for y in range(bot - int(h * 0.02), bot - int(h * 0.25), -1):
        r = sorted(merged(runs(m[y]), w * 0.05), key=lambda s: s[1] - s[0], reverse=True)[:2]
        if len(r) == 2 and min(s[1] - s[0] for s in r) > w * 0.04:
            feet = (y, sorted(r))
            break
    if not feet:
        return None
    y, (a, b) = feet
    gx = (a[1] + b[0]) / 2
    gap = {}
    # Nach oben dem Spalt folgen, bis er sich schließt (Schritt)
    while y > h * 0.35:
        row = m[y]
        r = runs(~row)
        # Lücke, die gx enthält oder ihm am nächsten liegt (innerhalb der Figur)
        best = None
        for s, e in r:
            if s == 0 or e == w:
                continue
            c = (s + e) / 2
            if abs(c - gx) < w * 0.08 and (best is None or abs(c - gx) < abs(best - gx)):
                best = c
        if best is None:
            break
        gx = best
        gap[y] = gx
        y -= 1
    if len(gap) < h * 0.08:
        return None
    hip = min(gap)
    return hip, gap


def extreme(m, f, y0, y1):
    """Äußerster Punkt in Blickrichtung f zwischen den Zeilen y0..y1 (Mündung) bzw. entgegen (Hand)."""
    best = None
    for y in range(int(y0), int(y1)):
        xs = np.nonzero(m[y])[0]
        if not len(xs):
            continue
        x = xs.max() if f > 0 else xs.min()
        if best is None or (x - best[0]) * f > 0:
            best = (x, y)
    return best


def shield_edge(m, f):
    h, w = m.shape
    rows = []
    for y in range(int(h * 0.1), int(h * 0.9)):
        xs = np.nonzero(m[y])[0]
        if len(xs):
            rows.append((y, xs.max() if f > 0 else xs.min()))
    far = max(r[1] for r in rows) if f > 0 else min(r[1] for r in rows)
    near = [y for y, x in rows if abs(x - far) < w * 0.07]
    return far, min(near), max(near)


def figure(fid, src, face, fly, meta):
    rgb, a = keyed(os.path.join(RAW, f'{src}-ganz.png'))
    k = HEIGHT / a.shape[0]
    size = (round(a.shape[1] * k), HEIGHT)
    rgb = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    m = a > 128
    h, w = m.shape
    out = {'w': w, 'h': h, 'face': face, 'fly': fly}
    ys = np.nonzero(m.any(1))[0]
    out['foot'] = int(ys.max())
    lg = legs(m)
    pieces = {}
    if lg:
        hip, gap = lg
        ov = int(h * 0.05)
        # Oberkörper: bis hip + ov, im Band weich ausblenden
        fade = np.ones(h)
        fade[hip + ov:] = 0
        band = np.arange(hip - ov, hip + ov)
        fade[band] = np.linspace(1, 0, len(band))
        # Beine von den Füßen nach oben verfolgen: je Zeile nur die Strecke, die an das Bein der Zeile darunter
        # anschließt. Wird sie viel breiter (Schild, Waffe, Hand berührt das Bein), auf die alte Breite kappen.
        # So bleiben Schild, Waffen und Hände am Oberkörper.
        L = np.zeros(m.shape, bool)
        R = np.zeros(m.shape, bool)
        fy = max(gap)
        side = {}
        for nm, P, pick in (('L', L, lambda r, g: [q for q in r if q[1] <= g + 1]), ('R', R, lambda r, g: [q for q in r if q[0] >= g - 1])):
            prev = None
            for y in range(int(ys.max()), hip - 2 * ov - 1, -1):
                g = gap.get(y, gap[hip] if y < hip else gap[fy])
                cand = pick(runs(m[y]), g)
                if nm == 'L':
                    cand = [(s0, min(e0, int(g))) for s0, e0 in cand]
                else:
                    cand = [(max(s0, int(g)), e0) for s0, e0 in cand]
                if prev is None:
                    seg = max(cand, key=lambda q: q[1] - q[0]) if cand else None
                else:
                    ov_c = [q for q in cand if q[0] < prev[1] + 2 and q[1] > prev[0] - 2]
                    seg = max(ov_c, key=lambda q: q[1] - q[0]) if ov_c else None
                    if seg is None and y < hip:
                        seg = prev
                if seg is None:
                    continue
                if prev is not None:
                    pw = prev[1] - prev[0]
                    lim = max(3, pw * 0.12)
                    seg = (max(seg[0], int(prev[0] - lim)), min(seg[1], int(prev[1] + lim)))
                    if seg[1] <= seg[0]:
                        seg = prev
                P[y, seg[0]:seg[1]] = True
                prev = seg
            side[nm] = P
        legm = cv2.dilate((L | R).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        L = cv2.dilate(L.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        R = cv2.dilate(R.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        # Oberkörper: alles außer den Beinen; im Hüftband die Beine weich mitnehmen (deckt den Ansatz)
        up = np.where(legm, 0, a).astype(np.float32)
        up = np.maximum(up, a * fade[:, None])
        pieces['oben'] = up.astype(np.uint8)
        pieces['beinL'] = np.where(L, a, 0).astype(np.uint8)
        pieces['beinR'] = np.where(R, a, 0).astype(np.uint8)
        L, R = pieces['beinL'], pieces['beinR']
        gx_hip = gap[hip]
        # Drehpunkte: Mitte des Beins auf Hüfthöhe
        for n, P in (('beinL', L), ('beinR', R)):
            cols = np.nonzero(P[hip] > 128)[0]
            cx = float(cols.mean()) if len(cols) else (gx_hip - w * 0.08 if n == 'beinL' else gx_hip + w * 0.08)
            out[n] = [round(cx, 1), int(hip - ov)]
        out['hip'] = int(hip)
    else:
        pieces['oben'] = a
        out['hip'] = int(h * 0.55)
    mz = extreme(m, face, h * 0.12, out['hip'])
    hd = extreme(m, -face, h * 0.3, out['hip'] + h * 0.1)
    # Kopf und Mitte am Körper (größte Fläche) messen, nicht an Drohne oder Geschütz daneben
    n_c, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    body = lab == (1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))) if n_c > 1 else m
    bys, bxs = np.nonzero(body)
    top = np.nonzero(body[bys.min()])[0]
    if fid in MUZZLE:
        mz = (w * MUZZLE[fid][0], h * MUZZLE[fid][1])
    if fid.split('-')[-1] in SHIELD:
        # Getragenes Schild: Vorderkante = äußerste Spalte in Blickrichtung; oben/unten = Zeilen, die bis fast dorthin reichen
        sx, top_y, bot_y = shield_edge(m, face)
        out['shield'] = [int(sx), int(top_y), int(bot_y)]
        mz = (sx, (top_y + bot_y) / 2)
    out['muzzle'] = [int(mz[0]), int(mz[1])]
    out['hand'] = [int(hd[0]), int(hd[1])]
    out['headTop'] = [int(top.mean()), int(h * TOP[fid]) if fid in TOP else int(bys.min())]
    out['center'] = [int((bxs.min() + bxs.max()) / 2), int(out['hip'] * 0.6)]
    out['pieces'] = list(pieces)
    for n, al in pieces.items():
        Image.fromarray(np.dstack([rgb, al]), 'RGBA').save(os.path.join(DST, f'fig-{fid}-{n}.webp'), 'WEBP', quality=Q)
    meta[fid] = out
    print(fid, 'Beine' if lg else 'ohne Beintrennung', size)


def main():
    os.makedirs(DST, exist_ok=True)
    meta = {}
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    if only:
        with open(os.path.join(DST, 'figuren.json')) as f:
            meta = json.load(f)
    for fid, (src, face, fly) in FIGS.items():
        if only and fid not in only:
            continue
        figure(fid, src, face, fly, meta)
    with open(os.path.join(DST, 'figuren.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))


if __name__ == '__main__':
    main()
