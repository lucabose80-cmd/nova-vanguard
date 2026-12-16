"""Gelenke automatisch aus dem ganzen Bild ablesen (für spiel_build.py).

Idee: Der Teile-Bogen und das ganze Bild zeigen dieselbe Figur. Starre Teile (Torso, Kopf, Waffe, Schild ...) werden
als Ganzes im ganzen Bild gesucht, Arme und Beine an ihren zwei Enden (Schulter/Hüfte und Hand/Fuß), weil sie im
Bogen anders angewinkelt sein können. Daraus ergibt sich für jedes Teil Lage und Drehung in der Ruhepose. Die Ruhepose
der Figur entspricht damit dem ganzen Bild: Kopf sitzt richtig, Gelenke liegen in den Pfannen, Waffe in der Hand.
Die Reihenfolge (vorne/hinten) wird aus den Überlappungen bestimmt: das Teil, dessen Farben dort zum ganzen Bild passen,
liegt vorne.
"""
import math
import numpy as np
import cv2

S0 = 0.25           # Suche auf einem Viertel der Auflösung
LIMBS = ('armL', 'armR', 'beinL', 'beinR')
HELD = ('waffe', 'falle', 'granate', 'medkit', 'sender', 'pistole')


def _rot(rgb, al, deg):
    """Bild um seine Mitte drehen, Leinwand vergrößern. Gibt (rgb, alpha, Matrix Teil->gedreht) zurück."""
    h, w = al.shape
    M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1.0)
    c, s = abs(M[0, 0]), abs(M[0, 1])
    nw, nh = int(h * s + w * c) + 2, int(h * c + w * s) + 2
    M[0, 2] += nw / 2 - w / 2
    M[1, 2] += nh / 2 - h / 2
    r = cv2.warpAffine(rgb, M, (nw, nh), flags=cv2.INTER_AREA, borderValue=0)
    a = cv2.warpAffine(al, M, (nw, nh), flags=cv2.INTER_AREA, borderValue=0)
    return r, a, M


EDGES = True


def _feat(rgb):
    """Farbe plus Kantenstärke (doppelt gewichtet): dunkle Waffe auf dunkler Rüstung unterscheidet sich vor allem
    an den Kanten."""
    g = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    e = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3))
    return np.dstack([rgb.astype(np.float32), np.minimum(e, 255) * (2 if EDGES else 0)])


def _search(G, rgb, al, scale, angles, win=None):
    """Beste Lage eines Bildausschnitts im ganzen Bild. Gibt (Fehler, Winkel, Matrix Teil->ganz) zurück.
    win = (x0, y0, x1, y1) in Pixeln des ganzen Bildes: erlaubter Bereich für die Mitte des Ausschnitts."""
    best = None
    k = S0 * scale
    small_rgb = cv2.resize(rgb, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    small_al = cv2.resize(al, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    for deg in angles:
        r, a, M = _rot(small_rgb, small_al, deg)
        m = (a > 200).astype(np.float32)
        if m.sum() < 30 or r.shape[0] >= G.shape[0] or r.shape[1] >= G.shape[1]:
            continue
        res = cv2.matchTemplate(G, _feat(r), cv2.TM_SQDIFF, mask=np.dstack([m] * 4)) / m.sum()
        if win is not None:
            ok = np.zeros_like(res, bool)
            cx0, cy0 = win[0] * S0 - r.shape[1] / 2, win[1] * S0 - r.shape[0] / 2
            cx1, cy1 = win[2] * S0 - r.shape[1] / 2, win[3] * S0 - r.shape[0] / 2
            ys, xs = np.mgrid[0:res.shape[0], 0:res.shape[1]]
            ok = (xs >= cx0) & (xs <= cx1) & (ys >= cy0) & (ys <= cy1)
            if not ok.any():
                continue
            res = np.where(ok, res, np.inf)
        mn, _, loc, _ = cv2.minMaxLoc(res)
        if best is None or mn < best[0]:
            # Teil-Pixel -> ganz-Pixel: skalieren (k), drehen (M), verschieben (loc), zurück auf volle Auflösung (1/S0)
            A = np.vstack([M, [0, 0, 1]]) @ np.diag([k, k, 1])
            A[0, 2] += loc[0]
            A[1, 2] += loc[1]
            A = np.diag([1 / S0, 1 / S0, 1]) @ A
            best = (mn, deg, A)
    return best


def composite_error(parts, fitres, order_, ganz):
    """Wie gut die Ruhepose das ganze Bild nachbildet: mittlere Farbabweichung über beiden Umrissen (kleiner = besser)."""
    H, W = ganz.shape[:2]
    comp = np.zeros((H, W, 3), np.float32)
    ca = np.zeros((H, W), np.float32)
    for n in order_:
        rgb, al = parts[n]
        A = fitres[n]['A'][:2]
        wr = cv2.warpAffine(rgb, A, (W, H), flags=cv2.INTER_AREA).astype(np.float32)
        wa = cv2.warpAffine(al, A, (W, H), flags=cv2.INTER_AREA).astype(np.float32)[..., None] / 255
        comp = comp * (1 - wa) + wr * wa
        ca = np.maximum(ca, wa[..., 0])
    from pilot_build import alpha_of
    ga = alpha_of(ganz) / 255.0
    region = (ga > 0.5) | (ca > 0.5)
    diff = np.abs(comp - ganz.astype(np.float32)).mean(2)
    diff = np.where((ga > 0.5) != (ca > 0.5), 255, diff)
    return float(diff[region].mean())


def fit(parts, ganz):
    """parts: name -> (rgb, alpha) im vollen Maßstab des Bogens; ganz: RGB des ganzen Bildes.
    Gibt name -> {'A': 3x3 Teil->ganz, 'err': Fehler, 'cap', 'tip'} zurück."""
    G = _feat(cv2.resize(ganz, None, fx=S0, fy=S0, interpolation=cv2.INTER_AREA))
    # Maßstab aus dem Torso
    tr, ta = parts['torso']
    best = None
    for sc in np.arange(0.6, 1.52, 0.04):
        b = _search(G, tr, ta, sc, [0])
        if b:
            b = (b[0] * (1 + 0.6 * abs(sc - 1)), *b[1:])
        if b and (best is None or b[0] < best[0][0]):
            best = (b, sc)
    (terr, _, TA), scale = best
    out = {'torso': {'A': TA, 'err': terr}, '_scale': float(scale)}
    th, tw = ta.shape
    tx0, ty0 = TA[0, 2], TA[1, 2]
    tw, th = tw * scale, th * scale
    tx1, ty1 = tx0 + tw, ty0 + th
    for name, (rgb, al) in parts.items():
        if name == 'torso':
            continue
        h, w = al.shape
        if name in LIMBS:
            ends = {}
            leg = name.startswith('bein')
            cap_win = (tx0 - 0.1 * tw, ty0 + 0.6 * th, tx1 + 0.1 * tw, ty1 + 0.25 * th) if leg else (tx0 - 0.3 * tw, ty0 - 0.05 * th, tx1 + 0.3 * tw, ty0 + 0.55 * th)
            L = h * scale
            for end, (y0, y1) in (('cap', (0, int(h * 0.32))), ('tip', (int(h * 0.68), h))):
                sub_a = al[y0:y1].copy()
                if end == 'cap':
                    win = cap_win
                else:
                    cx, cy = ends['cap']['ganz']
                    win = (cx - 0.5 * L, cy + 0.45 * L, cx + 0.5 * L, cy + 1.1 * L) if leg else (cx - 1.1 * L, cy - 1.1 * L, cx + 1.1 * L, cy + 1.1 * L)
                b = _search(G, rgb[y0:y1], sub_a, scale, range(-60, 61, 10), win)
                if b is None:
                    b = _search(G, rgb[y0:y1], sub_a, scale, range(-60, 61, 10))
                ys, xs = np.nonzero(sub_a > 128)
                c = np.array([xs.mean(), ys.mean() + y0, 1.0])
                Ab = b[2].copy()
                # Ausschnitt -> Teilkoordinaten: um y0 verschoben
                Ab = Ab @ np.array([[1, 0, 0], [0, 1, -y0], [0, 0, 1]])
                ends[end] = {'err': b[0], 'part': c[:2], 'ganz': (Ab @ c)[:2], 'deg': b[1]}
            out[name] = {'ends': ends, 'err': max(ends['cap']['err'], ends['tip']['err'])}
        elif name in HELD:
            continue
        elif name == 'kopf':
            b = _search(G, rgb, al, scale, range(-15, 16, 5), (tx0 + 0.1 * tw, ty0 - 0.45 * th, tx1 - 0.1 * tw, ty0 + 0.2 * th))
            out[name] = {'A': b[2], 'err': b[0]}
        else:
            b = _search(G, rgb, al, scale, range(-30, 31, 10))
            out[name] = {'A': b[2], 'err': b[0]}
    # Gliedmaßen: Lage aus den beiden Enden (Drehung so, dass Schulter->Hand zum ganzen Bild passt)
    for name in LIMBS:
        if name not in out:
            continue
        e = out[name]['ends']
        pc, pt = e['cap']['part'], e['tip']['part']
        gc, gt = e['cap']['ganz'], e['tip']['ganz']
        ang = math.atan2(gt[1] - gc[1], gt[0] - gc[0]) - math.atan2(pt[1] - pc[1], pt[0] - pc[0])
        lp, lg = np.hypot(*(pt - pc)), np.hypot(*(gt - gc))
        # Ist der Abstand im ganzen Bild viel kürzer/länger, passt eine Fundstelle nicht: nur die Schulter nehmen
        if not (0.75 < lg / (lp * scale) < 1.3):
            ang = math.radians(-e['cap']['deg'])
        c, s = math.cos(ang) * scale, math.sin(ang) * scale
        A = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])
        q = A @ np.array([pc[0], pc[1], 1.0])
        A[0, 2], A[1, 2] = gc[0] - q[0], gc[1] - q[1]
        out[name]['A'] = A
        out[name]['cap'] = pc
        out[name]['tip'] = pt
    # Gehaltene Teile (Waffe, Falle ...) als Ganzes suchen, auch stark gedreht
    for name in HELD:
        if name not in parts:
            continue
        rgb, al = parts[name]
        b = _search(G, rgb, al, scale, range(-90, 91, 10))
        out[name] = {'A': b[2], 'err': b[0]}
    return out


def inside(parts, fitres, ganz_alpha, name):
    """Anteil des Teils, der in der Ruhepose innerhalb der Figur im ganzen Bild liegt (1 = passt)."""
    rgb, al = parts[name]
    H, W = ganz_alpha.shape
    wa = cv2.warpAffine(al, fitres[name]['A'][:2], (W, H), flags=cv2.INTER_NEAREST) > 128
    n = wa.sum()
    return float((wa & (ganz_alpha > 60)).sum() / n) if n else 0.0


def order(parts, fitres, ganz, names):
    """Reihenfolge von hinten nach vorne aus den Überlappungen im ganzen Bild (Liste der Namen).
    Paarweise: das Teil, dessen Farben in der Überlappung zum ganzen Bild passen, liegt vorne. Feste Regeln:
    Kopf vor dem Torso, Beine hinter dem Torso. Widersprüche werden über das schwächste Paar aufgelöst."""
    H, W = ganz.shape[:2]
    warped = {}
    for n in names:
        rgb, al = parts[n]
        A = fitres[n]['A'][:2]
        warped[n] = (cv2.warpAffine(rgb, A, (W, H), flags=cv2.INTER_AREA).astype(np.int32),
                     cv2.warpAffine(al, A, (W, H), flags=cv2.INTER_AREA) > 200)
    g = ganz.astype(np.int32)
    edges = {}  # (hinten, vorne) -> Gewicht
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            pair = {a, b}
            if pair == {'kopf', 'torso'}:
                edges[('torso', 'kopf')] = 1e9
                continue
            if 'torso' in pair and any(n.startswith('bein') for n in pair):
                edges[(a if a.startswith('bein') else b, 'torso')] = 1e9
                continue
            ov = warped[a][1] & warped[b][1]
            if ov.sum() < 200:
                continue
            da = np.abs(warped[a][0][ov] - g[ov]).mean()
            db = np.abs(warped[b][0][ov] - g[ov]).mean()
            front, back = (a, b) if da < db else (b, a)
            edges[(back, front)] = float(ov.sum()) * abs(da - db)
    result, left = [], set(names)
    while left:
        free = [n for n in left if not any(b == n and a in left for (a, b) in edges)]
        if not free:
            # Zyklus: schwächste Kante unter den verbleibenden entfernen
            cand = [(w, e) for e, w in edges.items() if e[0] in left and e[1] in left]
            del edges[min(cand)[1]]
            continue
        n = min(free, key=lambda x: names.index(x))
        result.append(n)
        left.remove(n)
    return result




def place_held(order, parents):
    """Gehaltene Teile direkt hinter ihre Hand legen (die Hand umgreift sie), den Schild direkt davor."""
    out = [n for n in order if n not in HELD and n != 'schild']
    for n in order:
        if n in HELD or n == 'schild':
            p = parents.get(n)
            i = out.index(p) if p in out else len(out)
            out.insert(i + (1 if n == 'schild' else 0), n)
    return out


def unhide_held(parts, fitres, order_, ganz_shape):
    """Gehaltene Teile, die in der Ruhepose fast ganz verdeckt sind, nach vorne holen (bis sie zu sehen sind)."""
    H, W = ganz_shape[:2]
    al = {n: cv2.warpAffine(parts[n][1], fitres[n]['A'][:2], (W, H), flags=cv2.INTER_NEAREST) > 128 for n in order_}
    out = list(order_)
    for n in HELD:
        if n not in out or al[n].sum() == 0:
            continue
        while True:
            i = out.index(n)
            cover = np.zeros((H, W), bool)
            for m in out[i + 1:]:
                cover |= al[m]
            if (al[n] & ~cover).sum() / al[n].sum() >= 0.35 or i == len(out) - 1:
                break
            out[i], out[i + 1] = out[i + 1], out[i]
    return out
