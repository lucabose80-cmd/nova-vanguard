# Baut aus glyphs.json die Farbschrift nova-icons.ttf (COLRv0) und die CSS-Datei mit unicode-range.
# Aufruf: node tools/pixelfont/build.mjs && python3 tools/pixelfont/build.py
import json, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

here = os.path.dirname(__file__)
data = json.load(open(os.path.join(here, 'glyphs.json')))
pal = data['pal']
colors = sorted(pal)
def rgba(h): return (int(h[1:3], 16) / 255, int(h[3:5], 16) / 255, int(h[5:7], 16) / 255, 1.0)
cell, x0, y0, N = 80, 20, -110, 12

def rect_glyph(rects):
    pen = TTGlyphPen(None)
    for (x, y, w) in rects:
        l = x0 + x * cell; r = l + w * cell
        t = y0 + (N - y) * cell; b = t - cell
        pen.moveTo((l, b)); pen.lineTo((l, t)); pen.lineTo((r, t)); pen.lineTo((r, b)); pen.closePath()
    return pen.glyph()

order = ['.notdef', 'space', 'vs16', 'zwj']
glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph(), 'vs16': TTGlyphPen(None).glyph(), 'zwj': TTGlyphPen(None).glyph()}
cmap = {0x20: 'space', 0xfe0f: 'vs16', 0x200d: 'zwj'}
colr = {}
ligs = []
metrics = {n: (1000 if n in ('.notdef', 'space') else 0, 0) for n in order}
unicodes = set()
for i, g in enumerate(data['glyphs']):
    name = f'i{i}'
    layer_names = []
    allr = []
    for c, rects in g['layers'].items():
        ln = f'{name}_{c}'
        glyphs[ln] = rect_glyph(rects); order.append(ln); metrics[ln] = (1000, 0)
        layer_names.append((ln, colors.index(c))); allr += rects
    glyphs[name] = rect_glyph(allr); order.append(name); metrics[name] = (1000, 0)
    colr[name] = layer_names
    if len(g['cps']) == 1:
        for c in g['cps'] + g['cpsAll']:
            cmap[c] = name; unicodes.add(c)
    else:
        ligs.append((g['cps'], name))
glyphs.update({})
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
gt = fb.font['glyf']
def lsb(n):
    g = gt[n]
    if g.numberOfContours == 0: return 0
    g.recalcBounds(gt); return g.xMin
fb.setupHorizontalMetrics({n: (w, lsb(n)) for n, (w, _) in metrics.items()})
fb.setupHorizontalHeader(ascent=900, descent=-200)
fb.setupNameTable({'familyName': 'NovaIcons', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200)
fb.setupPost()
font = fb.font
font['COLR'] = buildCOLR(colr, version=0)
font['CPAL'] = buildCPAL([[rgba(pal[c]) for c in colors]])
if ligs:
    names = {v: k for k, v in cmap.items()}
    fea = 'languagesystem DFLT dflt;\nfeature liga {\n'
    for cps, ln in ligs:
        comps = ' '.join(cmap[c] for c in cps[:1]) + ' zwj ' + ' '.join(cmap[c] for c in cps[1:])
        fea += f'  sub {comps} vs16 by {ln};\n  sub {comps} by {ln};\n'
    fea += '} liga;\n'
    addOpenTypeFeaturesFromString(font, fea)
dst = os.path.join(here, '..', '..', 'src', 'pixel', 'nova-icons.ttf')
font.save(dst)
cps = sorted(unicodes | {0xfe0f, 0x200d})
rng = ', '.join(f'U+{c:X}' for c in cps)
open(os.path.join(here, '..', '..', 'src', 'pixel', 'icon-font.css'), 'w').write(
    "/* Erzeugt von tools/pixelfont/build.py: Pixel-Symbole statt System-Emojis */\n"
    "@font-face {\n  font-family: 'NovaIcons';\n  src: url('./nova-icons.ttf') format('truetype');\n  font-display: block;\n"
    f"  unicode-range: {rng};\n}}\n")
print('ok', len(data['glyphs']), os.path.getsize(dst))
