"""Kompanie-Bilder (kompanien.mjs) freistellen und nach public/art/h2/kompanie-<id>.webp legen.
  python3 tools/imagegen/kompanien_build.py
"""
import os, sys
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from figur_build import keyed  # noqa: E402

RAW = os.path.join(HERE, 'out', 'raw', 'kompanien')
DST = os.path.join(HERE, '..', '..', 'public', 'art', 'h2')
H = 160
for f in sorted(os.listdir(RAW)):
    if not f.endswith('.png'):
        continue
    rgb, a = keyed(os.path.join(RAW, f))
    k = H / a.shape[0]
    size = (max(1, round(a.shape[1] * k)), H)
    rgb = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    Image.fromarray(np.dstack([rgb, a]), 'RGBA').save(os.path.join(DST, f'kompanie-{f[:-4]}.webp'), 'WEBP', quality=84)
    print(f, size)
