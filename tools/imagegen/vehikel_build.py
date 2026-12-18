"""Fahrzeuge (vehikel.mjs) freistellen und nach public/art/h2/veh-<id>.webp legen, Maße und Mündung in vehikel.json.
  python3 tools/imagegen/vehikel_build.py
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from figur_build import keyed  # noqa: E402

RAW = os.path.join(HERE, 'out', 'raw', 'fahrzeuge')
DST = os.path.join(HERE, '..', '..', 'public', 'art', 'h2')
W = 420
# Vorhandene Einträge behalten, nur neu erzeugte Fahrzeuge ersetzen (Rohbilder liegen nicht im Repo)
META = os.path.join(DST, 'vehikel.json')
meta = json.load(open(META)) if os.path.exists(META) else {}
only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
for f in sorted(os.listdir(RAW)):
    if not f.endswith('.png'):
        continue
    vid = f[:-4]
    if only and vid not in only:
        continue
    rgb, a = keyed(os.path.join(RAW, f))
    k = W / a.shape[1]
    size = (W, max(1, round(a.shape[0] * k)))
    rgb = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    Image.fromarray(np.dstack([rgb, a]), 'RGBA').save(os.path.join(DST, f'veh-{vid}.webp'), 'WEBP', quality=84)
    m = a > 128
    ys, xs = np.nonzero(m)
    # Mündung: äußerster Punkt nach rechts im oberen 70 % der Höhe
    top = ys.min() + (ys.max() - ys.min()) * 0.7
    sel = ys < top
    i = np.argmax(np.where(sel, xs, -1))
    meta[vid] = {'w': size[0], 'h': size[1], 'muzzle': [int(xs[i]), int(ys[i])], 'foot': int(ys.max())}
    print(vid, size, meta[vid]['muzzle'])
json.dump(meta, open(META, 'w'), separators=(',', ':'))
