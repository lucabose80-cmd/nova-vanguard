"""Fraktions- und Gegnerschiffe (schiffe_fraktionen.mjs) freistellen, nach public/art/h2/raumschiff-<id>.webp, Maße in raumschiff.json.
  python3 tools/imagegen/schiffe_fraktionen_build.py
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from figur_build import keyed  # noqa: E402

RAW = os.path.join(HERE, 'out', 'raw', 'schiffe2')
DST = os.path.join(HERE, '..', '..', 'public', 'art', 'h2')
META = os.path.join(DST, 'raumschiff.json')
meta = json.load(open(META)) if os.path.exists(META) else {}


def width(sid):
    if sid.endswith('-boss'):
        return 460
    if sid.endswith('-large'):
        return 300
    if sid.endswith('-small'):
        return 240
    return 460 if '-kreuzer' in sid else 260


for f in sorted(os.listdir(RAW)):
    if not f.endswith('.png'):
        continue
    sid = f[:-4]
    W = width(sid)
    rgb, a = keyed(os.path.join(RAW, f))
    k = W / a.shape[1]
    size = (W, max(1, round(a.shape[0] * k)))
    rgb = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    Image.fromarray(np.dstack([rgb, a]), 'RGBA').save(os.path.join(DST, f'raumschiff-{sid}.webp'), 'WEBP', quality=84)
    meta[sid] = {'w': size[0], 'h': size[1]}
    print(sid, size)
json.dump(meta, open(META, 'w'), separators=(',', ':'))
