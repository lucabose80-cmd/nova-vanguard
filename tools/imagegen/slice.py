"""Zerschneidet erzeugte Bögen in Einzelteile, stellt den Magenta-Hintergrund frei und speichert WebP.

  python3 tools/imagegen/slice.py            alle Bilder aus out/raw/ -> out/review/
  python3 tools/imagegen/slice.py crew/      nur Jobs, deren ID so beginnt

Bilder aus anderer Quelle (z. B. von Hand in Antigravity erzeugt) einfach als out/raw/<job-id>.png ablegen.
Raster und Teilnamen kommen aus plan.mjs --json (out/jobs.json, wird bei Bedarf erzeugt).
"""
import json, os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
MAX_EDGE = {'1K': 512, '2K': 1280}   # Zielgrößen im Spiel (Ladezeit, OTA-Bundle)


def jobs():
    p = os.path.join(OUT, 'jobs.json')
    if not os.path.exists(p):
        os.makedirs(OUT, exist_ok=True)
        txt = subprocess.check_output(['node', os.path.join(HERE, 'plan.mjs'), '--json'])
        open(p, 'wb').write(txt)
    return {j['id']: j for j in json.load(open(p))}


def key_out(img, tol=90):
    """Magenta (#FF00FF) und Nachbartöne transparent machen, Ränder weich auslaufen lassen."""
    img = img.convert('RGBA')
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            d = (255 - r) + g + (255 - b)
            if d < tol:
                px[x, y] = (r, g, b, 0)
            elif d < tol * 2 and g < min(r, b):
                # Farbsaum: Magenta-Anteil abziehen, halb durchsichtig
                px[x, y] = (r, min(r, b, g + 40), b, int(255 * (d - tol) / tol))
    return img


def trim(img):
    box = img.getbbox()
    return img.crop(box) if box else img


def fit(img, edge):
    s = edge / max(img.size)
    return img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS) if s < 1 else img


def main(prefix=''):
    all_jobs = jobs()
    raw = os.path.join(OUT, 'raw')
    n = 0
    for root, _, files in os.walk(raw):
        for f in files:
            if not f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                continue
            jid = os.path.relpath(os.path.join(root, os.path.splitext(f)[0]), raw).replace(os.sep, '/')
            if not jid.startswith(prefix) or jid not in all_jobs:
                continue
            job = all_jobs[jid]
            img = Image.open(os.path.join(root, f))
            cols, rows = job['grid']
            names = job.get('cells') or [str(i + 1) for i in range(cols * rows)]
            cw, ch = img.width / cols, img.height / rows
            dest = os.path.join(OUT, 'review', jid)
            os.makedirs(dest, exist_ok=True)
            for i, name in enumerate(names[: cols * rows]):
                cx, cy = i % cols, i // cols
                part = img.crop((round(cx * cw), round(cy * ch), round((cx + 1) * cw), round((cy + 1) * ch)))
                if job.get('chroma'):
                    part = trim(key_out(part))
                part = fit(part, MAX_EDGE.get(job['size'], 512) // (1 if cols * rows == 1 else 2))
                part.save(os.path.join(dest, f'{name}.webp'), 'WEBP', quality=82, method=6)
            n += 1
    print(f'{n} Bilder zerschnitten -> {os.path.join(OUT, "review")}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '')
