"""Zusatz-Ankerpunkte für Figuren (figuren.json): Drohne (Drohnenarzt) und Geschütz-Mündung (Geschützbauer).

Die Drohne bzw. das Geschütz ist ein eigenes, vom Körper getrenntes Bildteil. Das Skript setzt die drei
Stücke (oben, beinL, beinR) zusammen, sucht zusammenhängende Flächen und schreibt
  drone: [x, y]  Mitte der Drohne (Effekte starten dort)
  gun:   [x, y]  Mündung des Geschützes (vorderster Punkt der Geschützfläche)
Aufruf: python3 tools/imagegen/anker_extra.py [public/art/h2]
"""
import json, sys
from collections import deque
from PIL import Image

D = sys.argv[1] if len(sys.argv) > 1 else 'public/art/h2'


def alpha_of(fid, pieces):
    base = None
    for p in pieces:
        im = Image.open(f'{D}/fig-{fid}-{p}.webp').convert('RGBA')
        base = im if base is None else Image.alpha_composite(base, im)
    k = 4  # verkleinert suchen (schnell)
    a = base.getchannel('A').resize((base.width // k, base.height // k))
    return a, k


def components(a):
    w, h = a.size
    px = a.load()
    seen = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y] < 100 or seen[y][x]:
                continue
            q = deque([(x, y)]); seen[y][x] = True; pts = []
            while q:
                cx, cy = q.popleft(); pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny] >= 100:
                        seen[ny][nx] = True; q.append((nx, ny))
            comps.append(pts)
    comps.sort(key=len, reverse=True)
    return comps


def main():
    meta = json.load(open(f'{D}/figuren.json'))
    for fid, m in meta.items():
        cls = fid[fid.rfind('-') + 1:]
        if cls not in ('dronedoc', 'turret'):
            continue
        a, k = alpha_of(fid, m['pieces'])
        comps = components(a)
        body = comps[0]
        side = [c for c in comps[1:] if len(c) > len(body) * 0.02]
        if not side:
            # Teil hängt am Körper: im passenden Bildbereich suchen (Drohne oben links, Geschütz unten rechts)
            w, h = a.size; px = a.load(); cx = m['center'][0] / k
            if cls == 'dronedoc':
                pts = [(x, y) for y in range(int(h * 0.3)) for x in range(int(cx - w * 0.12)) if px[x, y] >= 100]
            else:
                pts = [(x, y) for y in range(int(h * 0.62), h) for x in range(int(cx + w * 0.15), w) if px[x, y] >= 100]
            if cls == 'turret' and pts and max(p[1] for p in pts if p[0] == max(q[0] for q in pts)) > h * 0.93:
                # nur ein Fuß gefunden: Geschütz steht hinter der Figur (links unten)
                pts = [(x, y) for y in range(int(h * 0.68), int(h * 0.95)) for x in range(int(cx - w * 0.22)) if px[x, y] >= 100]
            if not pts:
                print(fid, 'kein eigenes Teil gefunden'); continue
            side = [pts]
        if cls == 'dronedoc':
            # oberstes Nebenteil = Drohne
            c = min(side, key=lambda c: sum(p[1] for p in c) / len(c))
            xs = [p[0] for p in c]; ys = [p[1] for p in c]
            m['drone'] = [round(sum(xs) / len(xs) * k), round(sum(ys) / len(ys) * k)]
        else:
            # unterstes großes Nebenteil = Geschütz, Mündung = vorderster Punkt (Blickrichtung rechts)
            c = max(side, key=lambda c: len(c))
            mx = max(p[0] for p in c)
            ys = [p[1] for p in c if p[0] >= mx - 1]
            m['gun'] = [round(mx * k), round(sum(ys) / len(ys) * k)]
        print(fid, m.get('drone') or m.get('gun'))
    json.dump(meta, open(f'{D}/figuren.json', 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
