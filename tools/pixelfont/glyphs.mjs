// Pixel-Symbole als Schrift: ersetzt die System-Emojis im ganzen Spiel (Text, Buttons, Canvas).
// Jedes Symbol ist ein 10x10-Raster (Buchstaben = Palette), build.py macht daraus eine Farbschrift (COLRv0),
// die per @font-face vor den System-Emojis greift. Die dunkle Kontur wird automatisch gezogen.
export const PAL = {
  w: '#f4f6fa', l: '#c8d0e0', g: '#8a93a8', G: '#4a5268',
  r: '#e8504a', R: '#8e2a34', o: '#ff9a2e', O: '#c0601c', y: '#ffd23d', Y: '#b88a22',
  b: '#4a9aea', B: '#27528f', c: '#4ee8ff', C: '#1f8fa8', n: '#62cc50', N: '#2f7c38',
  p: '#a868e8', P: '#5c3a98', t: '#9a6a3a', T: '#5e3c20', s: '#f0c098', m: '#f07ab0', k: '#1a1e28',
};
const A = {};
const def = (codes, rows) => { for (const c of [].concat(codes)) A[c] = rows; };

def(['🛡', '🔰'], [
  '.bbbbbbbb.', '.bwwbbbbB.', '.bwbbbbbB.', '.bbbbyybbB', '.bbbbyybbB', '..bbbbbbB.', '..bbbbbbB.', '...bbbbB..', '....BBB...', '..........']);
def('💰', [
  '...tttt...', '....yy....', '...yyyy...', '..yywyyY..', '.yywyyyyY.', '.yyyyYyyY.', '.yyyyYyyY.', '.yyyyyyyY.', '..yyyyyY..', '..........']);
def(['🪙', '💸'], [
  '..........', '..yyyyyy..', '.yywwyyyY.', '.ywyyyyyY.', '.ywyyYyyY.', '.yyyyYyyY.', '.yyyyyyYY.', '..yYYYYY..', '..........', '..........']);
def(['🔒', '🔐', '🚪'], [
  '...gggg...', '..g....g..', '..g....g..', '.yyyyyyyY.', '.yyyyyyyY.', '.yyykkyyY.', '.yyykkyyY.', '.yyyyyyyY.', '.YYYYYYYY.', '..........']);
def('🗝', [
  '.yyy......', 'yy.yy.....', 'y...y.....', 'yy.yy.....', '.yyyyyyyyy', '......y.y.', '......y.y.', '..........', '..........', '..........']);
def(['🚀', '🛫'], [
  '......rr..', '.....rrrr.', '....lwwwr.', '...lwcwwl.', '..lwwwwll.', '.rlwwwll..', 'rrllll....', '.rrol.....', '..oy......', '.o........']);
def('⚔', [
  'l........l', 'wl......lw', '.wl....lw.', '..wl..lw..', '...wllw...', '...ttyt...', '..tw..wt..', '.tw....wt.', 'tt......tt', '..........']);
def('🗡', [
  '........ww', '.......wwl', '......wwl.', '.....wwl..', '..y.wwl...', '..yywl....', '...yy.....', '..tyy.....', '.tt.y.....', '..........']);
def(['🛰', '🛸'], [
  '..........', '.b...b....', '.bb.bb..c.', '.bbwbb.c..', '..lwwl.c..', '.bbwwbb...', '.bb.lbb...', '.b..gg.b..', '....gg....', '..........']);
def(['💥', '💨', '🩸'], [
  '....y..y..', '.y..yy.y..', '..yyoyoy..', '...oorry..', 'yyorrwroyy', '.yorrrroy.', '..ooryo...', '.y.yoyoy..', '....y..yy.', '..........']);
def('🚨', [
  '....rr....', '..r.rr.r..', '...rwwr...', '..rwrrrR..', '..rrrrrR..', '..rrrrrR..', '.llllllll.', '.gggggggg.', '..........', '..........']);
def(['⚠'], [
  '....yy....', '...yyyy...', '...yk.y...', '..yykkyy..', '..yykkyy..', '.yyyykyyy.', '.yyyyyyyy.', 'yyykkkyyyY', 'YYYYYYYYYY', '..........']);
def(['✅'], [
  '..........', '.nnnnnnnn.', '.nwwwwwwN.', '.nwwwwnwN.', '.nwwwnnwN.', '.nnwnnwwN.', '.nnnnwwwN.', '.nnnnnwwN.', '.NNNNNNNN.', '..........']);
def(['❌', '🚫'], [
  '..........', '.rr....rr.', '.rrr..rrr.', '..rrrrrr..', '...rrrr...', '...rrrr...', '..rrrrrr..', '.rrr..rrr.', '.rr....rr.', '..........']);
def(['⭐', '🌟', '🔆', '🎵', '🎬', '🎲'], [
  '....yy....', '....yy....', '...yyyy...', 'yyyywyyyyy', '.yyywyyyY.', '..yyyyyY..', '..yyyyYY..', '.yyY..yyY.', '.yY....yY.', '..........']);
def(['🔥'], [
  '....o.....', '....oo....', '...ooo.o..', '..oooyoo..', '..ooyyooo.', '.ooyyyyoo.', '.oyywyyoo.', '.ooyyyyoO.', '..ooyyoO..', '...OOOO...']);
def(['🤖'], [
  '....cc....', '....gg....', '.gllllllg.', '.lwccwccG.', '.lwccwccG.', '.llllllllG', '.lgkkkkgG.', '.gllllllG.', '..gg..gg..', '..........']);
def(['👾'], [
  '..p....p..', '...p..p...', '..pppppp..', '.ppwppwpp.', 'pppppppppp', 'p.pppppp.p', 'p.p....p.p', '...pp.pp..', '..........', '..........']);
def(['🎯'], [
  '..rrrrrr..', '.rwwwwwwr.', 'rwrrrrrrwr', 'rwrwwwwrwr', 'rwrwrrwrwr', 'rwrwrrwrwr', 'rwrwwwwrwr', 'rwrrrrrrwr', '.rwwwwwwr.', '..rrrrrr..']);
def(['📯', '🔔', '🔊'], [
  '..........', '.......yy.', '.....yyyyy', '..yyyyyyyy', 'ttyyyyyyyy', 'tyyyyyyyyy', '..yyyyyyy.', '....yyyyy.', '.....yy...', '..........']);
def(['👑'], [
  '..........', 'y...yy...y', 'yy..yy..yy', 'yyy.yy.yyy', 'yyyyyyyyyy', 'yyrwyyrwyy', 'yyyyyyyyyY', '.YYYYYYYY.', '..........', '..........']);
def(['🏰', '🏯', '🛐', '🏠', '🏪', '🏛'], [
  'g.g.gg.g.g', 'gggggggggg', '.gllllllg.', '.glllllllG', '.gllbbllgG', '.gllbbllgG', '.glllllllG', '.glllkkllG', '.glllkkllG', 'GGGGGGGGGG']);
def(['🌑', '🌙', '🌕'], [
  '...GGGG...', '..GggggG..', '.GgGggggG.', '.GggggGgG.', 'GggggggggG', 'GgGggggGgG', '.GgggggggG', '.GgggGggG.', '..GGgggG..', '...GGGG...']);
def(['⏩', '⏭'], [
  '..........', '.y..y.....', '.yy.yy....', '.yyyyyy...', '.yyyyyyy..', '.yyyyyy...', '.yy.yy....', '.y..y.....', '..........', '..........']);
def(['⬆'], [
  '....yy....', '...yyyy...', '..yyyyyy..', '.yyyyyyyy.', '...yyyy...', '...yyyy...', '...yyyy...', '...YYYY...', '..........', '..........']);
def(['🚚', '🚛'], [
  '..........', '.lllllll..', '.lwwwwlgg.', '.lwwwwlgcg', '.lllllllgg', '.llllllllg', '.GgGllGgGg', '..kk..kk..', '..........', '..........']);
def(['🚙', '🚑', '🚁'], [
  '..........', '..........', '...llll...', '..lwccwl..', '.llwccwll.', 'lllllllllg', 'lllllllllg', '.GGGlGGGg.', '.kkk.kkk..', '..........']);
def(['🔧', '🛠', '🔨', '⚒'], [
  '..ll.ll...', '.lgg.gl...', '.lg...gl..', '.lgggggl..', '..lggll...', '...tt.....', '....tt....', '.....tt...', '......tT..', '.......TT.']);
def(['🏴', '🏳'], [
  'gGGGGGG...', 'g.GGGGGG..', 'g.GGGGGGG.', 'g.GGGGGG..', 'g.GGGG....', 'g.........', 'g.........', 'g.........', 'gg........', '..........']);
def(['🚩'], [
  'gRRRR.....', 'grrrrrR...', 'grrrrrrR..', 'grrrrrR...', 'grrrR.....', 'g.........', 'g.........', 'g.........', 'gg........', '..........']);
def(['⚡'], [
  '......yy..', '.....yy...', '....yy....', '...yyyyyy.', '....yyyy..', '....yy....', '...yy.....', '..yy......', '..y.......', '..........']);
def(['📜', '📋', '🧾', '📖', '📝', '🏷', '🔖'], [
  '..........', '.wwwwwwww.', '.wGGGGGGl.', '.wwwwwwwl.', '.wGGGGGGl.', '.wwwwwwwl.', '.wGGGGwwl.', '.wwwwwwwl.', '.llllllll.', '..........']);
def(['📅'], [
  '.rrrrrrrr.', '.rwrrrrwr.', '.wwwwwwwl.', '.wgwgwgwl.', '.wwwwwwwl.', '.wgwgwgwl.', '.wwwwwwwl.', '.wgwgwwwl.', '.llllllll.', '..........']);
def(['🪐', '🌍', '🌎', '🌐', '🌌', '🏜'], [
  '...bbbb...', '..bnnbbb..', '.bnnnbbbB.', '.bnnbbnbB.', 'bbbbbnnnbB', 'bbbbbnnbbB', '.bbbbbbbB.', '.bbnnbbBB.', '..bBBBBB..', '...BBBB...']);
def(['🔩', '⚙', '🧲', '⛽', '🔋'], [
  '...g..g...', '.g.gggg.g.', '..gglllgg.', '.gglGGlgg.', 'gglGkkGlgg', 'gglGkkGlgg', '.gglGGlgg.', '..gglllgg.', '.g.gggg.g.', '...g..g...']);
def(['📦', '🗑', '💾', '🥫', '🧩', '🛤'], [
  '..........', '.tttttttt.', 'ttyttttyTt', 'ttttttttTT', 'tttttttTTT', 'ttttttttTT', 'ttttttttTT', 'tTTTTTTTTT', '.TTTTTTTT.', '..........']);
def(['📡', '📱', '📟'], [
  '..........', '..lllll...', '.lwwwllg..', 'lwwgllg...', 'lwgglg.cc.', 'lgglGg.c..', '.ggGGgc...', '...GG.....', '..GGGG....', '..........']);
def(['💣', '🧨'], [
  '.......y..', '......yoy.', '.....tt.y.', '....tg....', '..GGGGg...', '.GgGGGGG..', '.GgGGGGG..', '.GGGGGGG..', '..GGGGG...', '..........']);
def(['🎖', '🏆', '✊', '💪'], [
  '..bwwrr...', '..bwwrr...', '...bwr....', '....yy....', '...yyyy...', '..yywwyy..', '..ywyyyY..', '..yyyyyY..', '...yyyY...', '..........']);
def(['☠', '💀'], [
  '..wwwwww..', '.wwwwwwww.', 'wwwwwwwwwl', 'wkkwwwkkwl', 'wkkwwwkkwl', 'wwwwkkwwwl', '.wwwwwwwl.', '..wlwlwl..', '..wwwwwl..', '..........']);
def(['🧬'], [
  '.bb....cc.', '..bb..cc..', '...bbcc...', '....bc....', '...cbbb...', '..cc.bbb..', '.cc...bb..', '.bb...cc..', '..bb.cc...', '...bbc....']);
def(['🏗', '🏭'], [
  '......oooo', '.....o...o', '..o.oyyyyy', '..oo..o...', '..o.o.o...', '..ooooo...', '..o...o.g.', 'ggggggggggg'.slice(0, 10), '..........', '..........']);
def(['☄'], [
  '..........', '......oooo', '....oooyyo', '...ooyyyyo', '..ooyywyyo', '.oooyyyyo.', 'ooo.oyyo..', 'oo..oo....', 'o.........', '..........']);
def(['🧭'], [
  '...gggg...', '..gwwwwg..', '.gwwwrwwg.', 'gwwwwrwwwg', 'gwwwwkwwwg', 'gwwwbwwwwg', 'gwwwbwwwwg', '.gwwwwwwg.', '..gwwwwg..', '...gggg...']);
def(['🛩', '✈'], [
  '..........', '.....l....', '.....ll...', '.llllwwlll', 'llwwwwwwwc', '.llllwwlll', '.....ll...', '.....l....', '..........', '..........']);
def(['🚢', '⚓'], [
  '....l.....', '....ll....', '..........', '.llllllll.', '.wwwwwwww.', '.wcwcwcww.', '.BBBBBBBB.', '..BBBBBB..', 'bbbbbbbbbb', '..........']);
def(['🔬', '🔭', '🔎'], [
  '.....gg...', '....gwg...', '...gwg....', '..gwg.....', '..gg......', '.GGGG.....', '.GggG.....', 'GGGGGGGGG.', 'gggggggggg', '..........']);
def(['🪖'], [
  '..........', '...gggg...', '..gGGGGg..', '.gGGllGGg.', '.gGGGGGGg.', 'gGGGGGGGGg', 'ggggggggggg'.slice(0, 10), '.kk....kk.', '..........', '..........']);
def(['🔫'], [
  '..........', '..........', 'GGGGGGGGGG', 'GgggggggGG', 'GGGGGGGGGg', '...GgGGG..', '...GG.....', '...GG.....', '..........', '..........']);
def(['👥', '🤝', '👤', '🏃'], [
  '..........', '..ss..ss..', '.ssss.ssss', '.ssss.ssss', '..ss...ss.', '.bbbb.bbbb', 'bbbbbbbbbb', 'bbbbbbbbbb', 'B.bB..B.bB', '..........']);
def(['⛩', '🗼'], [
  '.rrrrrrrr.', 'rrrrrrrrrr', '..........', '.rrrrrrrr.', '..r....r..', '..r....r..', '..r....r..', '..r....r..', '..r....r..', '..........']);
def(['☁', '🌩', '🌊'], [
  '..........', '...llll...', '..lwwwwl..', '.llwwwwwl.', 'lwwwwwwwwl', 'lwwwwwwwwl', '.llllllll.', '..........', '..........', '..........']);
def(['🗺', '📍', '📌'], [
  '...rrrr...', '..rwwrrR..', '..rwrrrR..', '..rrrrrR..', '...rrrR...', '....rR....', '....gg....', '....g.....', '..........', '..........']);
def(['💤'], [
  '.bbbbb....', '....b.....', '...b......', '..bbbbb...', '......bbb.', '.......b..', '......b...', '.....bbb..', '..........', '..........']);
def(['💉', '🩹'], [
  '.......ll.', '......lwl.', '.....lwl..', '...cclwl..', '..cwcll...', '.cwcl.....', 'ggcl......', 'g.........', '..........', '..........']);
def(['👹', '🧟'], [
  'w........w', 'ww.rrrr.ww', '.rrrrrrrr.', 'rrykrrkyrr', 'rrykrrkyrr', 'rrrrrrrrrr', 'rrwrwrwrrr', '.rwwwwwwr.', '..rrrrrr..', '..........']);
def(['🏺'], [
  '..tttttt..', '...tttT...', '..ttTTtt..', '.ttyyyytT.', '.tttttttT.', '.tttttttT.', '.ttttttTT.', '..tttttT..', '...TTTT...', '..........']);
def(['🌋'], [
  '....o.o...', '...o.yo...', '....yyo...', '...gggG...', '..ggrrgG..', '..gggGGgG.', '.ggggggggG', 'ggggggggGG', 'GGGGGGGGGG', '..........']);
def(['🪲', '🐛', '🐌'], [
  '.k......k.', '..k....k..', '...gggg...', '..gGGGGg..', '.gGGwwGGg.', '.gGGGGGGg.', 'kgGGwwGGgk', '.gGGGGGGg.', '..gggggg..', '..k....k..']);
def(['🔗'], [
  '..gggg....', '.g....g...', '.g..gggggg', '.g..g...g.', '..gggg..g.', '....g...g.', '....gggg..', '..........', '..........', '..........']);
def(['🎓'], [
  '....kk....', '..kkkkkk..', 'kkkkkkkkkk', '..kkkkkk..', '..kk..kk..', '..kkkkkk..', '.......y..', '.......y..', '.......yy.', '..........']);
def(['➕', '✚'], [
  '..........', '...rrrr...', '...rwwr...', '.rrrwwrrr.', '.rwwwwwwr.', '.rwwwwwwr.', '.rrrwwrrr.', '...rwwr...', '...rrrr...', '..........']);
def(['✨', '🌠', '💫'], [
  '....y.....', '....y..y..', '...yyy.y..', 'yyyywyyyyy', '...yyy....', '....y.....', '.....yyy..', '....yywyy.', '.....yyy..', '..........']);
def(['🕳'], [
  '..........', '..GGGGGG..', '.GkkkkkkG.', 'GkkkkkkkkG', 'GkkkkkkkkG', '.GkkkkkkG.', '..GGGGGG..', '..........', '..........', '..........']);
def(['🔷', '💎', '💠', '🧊', '❄'], [
  '..........', '...cccc...', '..cwwccC..', '.cwcccccC.', 'cccccccccC', '.cccccccC.', '..cccccC..', '...cccC...', '....CC....', '..........']);
def(['⛺', '🏕'], [
  '....t.....', '...ttt....', '..tyytt...', '.ttyyytt..', '.tyyyyytT.', 'ttyykkyytT', 'tyyykkyytT', 'TTTTTTTTTT', '..........', '..........']);
def(['📊', '📈', '🔢'], [
  '..........', '.........g', '.....b...g', '.....b.n.g', '.b...b.n.g', '.b.r.b.n.g', '.b.r.b.n.g', 'gggggggggg', '..........', '..........']);
def(['⏳', '⏱'], [
  '.gggggggg.', '..wwwwww..', '...wwww...', '....ww....', '....yy....', '...yyyy...', '..yyyyyy..', '.gggggggg.', '..........', '..........']);
def(['👁'], [
  '..........', '..........', '...wwww...', '.wwwbbwww.', 'wwwbbkbwww', '.wwwbbwww.', '...wwww...', '..........', '..........', '..........']);
def(['❤', '💚'], [
  '..........', '.rrr..rrr.', 'rwrrrrrrrR', 'rwrrrrrrrR', 'rrrrrrrrrR', '.rrrrrrrR.', '..rrrrrR..', '...rrrR...', '....rR....', '..........']);
def(['🆘', '🆕', '❔'], [
  '..........', '.rrrrrrrr.', '.rwwrwwwr.', '.rwrrwrwR.', '.rwwrwwwR.', '.rrrwrwrR.', '.rwwwrwrR.', '.rrrrrrrR.', '..........', '..........']);
def(['☣'], [
  '....yy....', '..yyyyyy..', '.yyykkyyy.', '.yykyykyy.', 'yyykyykyyy', '.yykkkkyy.', '..yyyyyy..', '...yyyy...', '..........', '..........']);
def(['🕊', '🦅', '🐦'], [
  '..........', '.....w....', '....ww.ww.', '...www.ww.', '.wwwwwwww.', '.wwwwwwl..', '..wwwwl...', '....yy....', '..........', '..........']);
def(['🕯'], [
  '....o.....', '...oyo....', '....y.....', '...www....', '...wlw....', '...wlw....', '...wlw....', '..tttt....', '..........', '..........']);
def(['🍄', '🌱', '🌿'], [
  '..........', '...rrrr...', '..rwrwrr..', '.rrrrrwrr.', '.rrrrrrrr.', '..........', '....ww....', '....ww....', '...wwww...', '..........']);
def(['🐺', '🦊', '🐻', '🐕', '🐍', '🐉', '🦎', '🦏', '🦷', '🏇'], [
  '.t......t.', '.tt....tt.', '.tttttttt.', 'tttttttttT', 'tkkttttkkt', 'tttttttttT', 'tttwttwtTT', '.ttttttTT.', '..tkkkkT..', '..........']);
def(['🪨', '🗿', '🧱'], [
  '..........', '..gggggg..', '.gllllggG.', 'gllllgggGG', 'glllgggggG', 'gggggggGGG', 'gggggggGGG', '.GGGGGGGG.', '..........', '..........']);
def(['🧪'], [
  '...gggg...', '....gg....', '....gg....', '...gwwg...', '..gwnnng..', '.gwnnnnng.', '.gnnnnnnG.', '..gGGGGg..', '..........', '..........']);
def(['🥾'], [
  '..tt......', '..tt......', '..tt......', '..ttt.....', '..tTttt...', '..tTTtttt.', '.ttttttttt', '.TTTTTTTTT', '..........', '..........']);
def(['🔱'], [
  'g..g..g...', 'g..g..g...', 'g..g..g...', 'gggggggg..', '...gg.....', '...gg.....', '...gg.....', '...gg.....', '..........', '..........']);
def(['👽'], [
  '..........', '..nnnnnn..', '.nnnnnnnn.', 'nnkknnkknn', 'nkkkknkkkn', 'nnkknnkknn', '.nnnnnnnn.', '..nnnnnn..', '...nnnn...', '..........']);
def(['🔄', '♻'], [
  '..........', '..nnnn....', '.n....n...', '.n.....nn.', '.........n', 'n.........', 'nn.....n..', '...n....n.', '....nnnn..', '..........']);
def(['🟩', '🟢'], ['..........', '...nnnn...', '..nwnnnN..', '.nwnnnnnN.', '.nnnnnnnN.', '.nnnnnnnN.', '.nnnnnnNN.', '..nNNNNN..', '...NNNN...', '..........']);
def(['🔴'], ['..........', '...rrrr...', '..rwrrrR..', '.rwrrrrrR.', '.rrrrrrrR.', '.rrrrrrrR.', '.rrrrrrRR.', '..rRRRRR..', '...RRRR...', '..........']);
def(['🟠'], ['..........', '...oooo...', '..owoooO..', '.owooooOO.', '.ooooooOO.', '.ooooooOO.', '.oooooOOO.', '..oOOOOO..', '...OOOO...', '..........']);
def(['🟤'], ['..........', '...tttt...', '..twtttT..', '.twttttTT.', '.ttttttTT.', '.ttttttTT.', '.tttttTTT.', '..tTTTTT..', '...TTTT...', '..........']);

// Fahrzeuge und Truppenarten: eigene Codepunkte im privaten Bereich (U+E100...)
export const PUA = {};
const veh = (id, code, rows) => { PUA[id] = code; A[String.fromCodePoint(code)] = rows; };
veh('pirate', 0xe110, [
  'gkkkkkk...', 'g.kkkkkkk.', 'gkkwkkwkk.', 'gkkkwwkkk.', 'gkkwkkwkk.', 'g.kkkkkk..', 'g.........', 'g.........', 'gg........', '..........']);

veh('transport', 0xe100, [
  '..........', '..........', '.lllllll..', '.lwwwwlgg.', '.lwwwwlgcg', '.lllllllgg', '.llllllllg', '.GgGllGgGg', '..kk..kk..', '..........']);
veh('walker', 0xe101, [
  '..lllll...', '.lwccwwl..', '.lllllllg.', '.lGllGlgg.', '..lllllg..', '..g.g.g...', '..g...g...', '.gg...gg..', '.kk...kk..', '..........']);
veh('scout', 0xe102, [
  '..........', '..........', '....cc....', '..llwwll..', '.lwwccwwlg', 'llllllllGg', '.gGGGGGGg.', '..c.cc.c..', '..........', '..........']);
veh('bunker', 0xe103, [
  '..........', '.gggggggg.', 'glllllllgg', 'gwwwwwlggg', 'glkkkllggg', 'gllllllggg', 'GGGGGGGGGG', '.kGkGkGkG.', '..kk..kk..', '..........']);
veh('assault', 0xe104, [
  '...rr.....', '..lllll...', '.lwwcwwl..', '.lllllll..', 'gllGGGllg.', 'g.lllll.g.', '..lg.gl...', '..gg.gg...', '.kkk.kkk..', '..........']);
veh('siege', 0xe105, [
  '.....gggg.', '.llllggGg.', 'lwwwllGGg.', 'lllllllGg.', 'gllGGllll.', 'g.lllllg..', '.gl.g.lg..', '.gg...gg..', 'kkk...kkk.', '..........']);
veh('bike', 0xe106, [
  '..........', '......gg..', '.....ggl..', '..rrrrr...', '.rrwrrrrg.', 'rrrrrrrr..', 'kggk.kggk.', 'kGGk.kGGk.', '.kk...kk..', '..........']);
veh('artillery', 0xe107, [
  '.......rr.', '......rr..', '.....rl...', '..lllll...', '.lwwwwlg..', 'llllllllg.', '.GGGGGGg..', '..cc.cc...', '..........', '..........']);
veh('stomper', 0xe108, [
  '..........', '..gggggg..', '.gllwwllg.', 'ggllllllgg', 'gllllllllg', 'gllllllllg', 'gg.gg.gg.g', 'gg.gg.gg.g', 'kk.kk.kk.k', '..........']);
veh('prism', 0xe109, [
  '...c......', '..ccc.....', '.lllllll..', 'lwwcwwwlg.', 'llllllllg.', 'GGGGGGGGg.', 'kGkGkGkGk.', '.kkkkkkk..', '..........', '..........']);
veh('miner', 0xe10a, [
  '..........', '.....yy...', '...llyyy..', '.lwwll.y..', 'lllllllll.', 'GGGGGGGGGG', 'gkgkgkgkgk', '.kkkkkkkk.', '..........', '..........']);
veh('medevac', 0xe10b, [
  '..g.g.g.g.', '.ggggggggg', '...gggg...', '..lllwwl..', '.lllrwrll.', 'lllrrwrrll', '.lllwrwll.', '..GGGGGG..', '...k..k...', '..........']);
veh('gunship', 0xe10c, [
  'gggggggggg', '....gg....', '..lllllll.', '.lwcclllg.', 'lllllllll.', 'gGGGGGGgrr', '..g.g.....', '.gggggg...', '..........', '..........']);
veh('carrier', 0xe10d, [
  '..........', '.c......c.', '.c.llll.c.', 'cc.lwwl.cc', 'gggllllggg', '.GGGGGGGG.', '...cccc...', '..c....c..', '..........', '..........']);
veh('dropship', 0xe10e, [
  '..........', '....ll....', '...lwwl...', '..llccll..', '.llllllll.', 'glllllllg.', 'gg.gggg.gg', 'gg......gg', 'kk......kk', '..........']);

def(['🦾', '🦿'], A['\ue105']);
export const GLYPHS = A;
