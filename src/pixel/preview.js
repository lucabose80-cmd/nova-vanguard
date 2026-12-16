// Entwickler-Vorschau aller Figuren und Animationen: /preview.html
import { getRig, CHARACTERS, VARIANTS, rigFor } from './rig/rig.js';
import { getPortrait } from './rig/portraits.js';

const out = document.getElementById('out');
const S = 5;

// Fraktionen x Klassen/Unterklassen (Look-Vergleich)
for (const origin of ['terran', 'android', 'xeno', 'pirate', 'order', 'helix', 'guild', 'militia', 'syndicate']) {
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'faction-' + origin;
  row.style.background = '#3a2420';
  for (const [cls, subs] of Object.entries(VARIANTS)) {
    for (const sub of Object.keys(subs)) {
      const a = rigFor({ classId: cls, subclassId: sub, origin, traits: [] });
      const f = a.idle[1];
      const c = document.createElement('canvas');
      c.width = f.w * 4;
      c.height = f.h * 4;
      c.title = origin + '/' + cls + '/' + sub;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, c.width, c.height);
      row.appendChild(c);
    }
  }
  out.appendChild(row);
}

// Alle Unterklassen (idle + Angriff)
{
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'variants';
  row.style.background = '#3a2420';
  for (const [cls, subs] of Object.entries(VARIANTS)) {
    for (const sub of Object.keys(subs)) {
      const a = rigFor({ classId: cls, subclassId: sub, origin: 'terran', traits: cls === 'soldier' && sub === 'vanguard' ? ['shieldDrone'] : [] });
      for (const f of [a.idle[1], a.attack[1]]) {
        const c = document.createElement('canvas');
        c.width = f.w * 5;
        c.height = f.h * 5;
        c.title = cls + '/' + sub;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(f.img, 0, 0, c.width, c.height);
        row.appendChild(c);
      }
    }
  }
  out.appendChild(row);
}

// Aufstellung aller Figuren (Silhouetten-Vergleich)
{
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'lineup';
  for (const id of ['soldier', 'guardian', 'medic', 'sniper', 'scrapbot', 'raider']) {
    const a = getRig(id);
    for (const f of [a.idle[0], a.walk[2], a.walk[6], a.attack[1]]) {
      const c = document.createElement('canvas');
      c.width = f.w * 6;
      c.height = f.h * 6;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, c.width, c.height);
      row.appendChild(c);
    }
  }
  out.appendChild(row);
}

// Alle Porträts
{
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'portraits';
  for (const id of ['soldier', 'guardian', 'medic', 'sniper']) {
    const pc = getPortrait(id);
    const c = document.createElement('canvas');
    c.width = pc.width * 6;
    c.height = pc.height * 6;
    c.style.background = 'radial-gradient(circle at 50% 35%,#3a4f8a,#151a33 70%)';
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pc, 0, 0, c.width, c.height);
    row.appendChild(c);
  }
  out.appendChild(row);
}

// Steckbrief-Probe
{
  const card = document.createElement('div');
  card.id = 'steckbrief';
  card.style.cssText = 'display:inline-flex;gap:22px;align-items:flex-start;background:linear-gradient(160deg,#1d2448,#121731);border:2px solid #3ee0ff55;border-radius:16px;padding:18px 22px;margin-bottom:20px';
  const pc = getPortrait('soldier');
  const c = document.createElement('canvas');
  c.width = pc.width * 7;
  c.height = pc.height * 7;
  c.style.cssText = 'background:radial-gradient(circle at 50% 35%,#3a4f8a,#151a33 70%);border-radius:12px';
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pc, 0, 0, c.width, c.height);
  card.appendChild(c);
  const info = document.createElement('div');
  info.innerHTML = `<div style="font-size:30px;font-weight:800">Kael</div>
    <div style="color:#3ee0ff;font-weight:700;margin:2px 0 12px">Soldat · Sturmtruppe</div>
    <div style="display:grid;grid-template-columns:auto auto;gap:6px 18px;font-size:16px">
      <span>Angriff</span><b>22</b><span>Leben</span><b>225</b><span>Level</span><b>6</b><span>Seltenheit</span><b>Gewöhnlich</b></div>
    <div style="margin-top:14px;color:#8a93b8;max-width:260px">Eigenschaften und Synergien kommen aus dem neuen Rekrutierungssystem.</div>`;
  card.appendChild(info);
  out.appendChild(card);
}

// Vergleich der Detailstufen (gleiche Bildschirmgröße)
{
  const h = document.createElement('h3');
  h.textContent = 'Detailstufen: 1 (alt) · 2 (Schattierung) · 3 (doppelte Auflösung)';
  out.appendChild(h);
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'compare';
  const sets = [[getRig('soldier', 1), 8], [getRig('soldier'), 8], [getRig('soldierHD'), 4]];
  for (const [anims, sc] of sets) {
    for (const f of [anims.idle[0], anims.walk[1], anims.walk[3], anims.walk[5], anims.attack[1]]) {
      const c = document.createElement('canvas');
      c.width = f.w * sc;
      c.height = f.h * sc;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.w * sc, f.h * sc);
      row.appendChild(c);
    }
    const sp = document.createElement('div');
    sp.style.width = '30px';
    row.appendChild(sp);
  }
  out.appendChild(row);
}
for (const id of Object.keys(CHARACTERS)) {
  const anims = getRig(id);
  const h = document.createElement('h3');
  h.textContent = id;
  out.appendChild(h);
  const row = document.createElement('div');
  row.className = 'row';
  for (const [name, frames] of Object.entries(anims)) {
    if (!Array.isArray(frames)) continue;
    frames.forEach((f) => {
      const c = document.createElement('canvas');
      c.width = f.w * S;
      c.height = f.h * S;
      c.title = name;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.w * S, f.h * S);
      ctx.fillStyle = '#ff0';
      ctx.fillRect(f.ax * S, f.ay * S, S, S);
      row.appendChild(c);
    });
  }
  out.appendChild(row);
}

// Gebiete: je Gebiet die vier Abschnitte und die Boss-Zone mit Gegner
{
  const { BIOMES, sceneFor, drawBiome, enemyRigId, spawnWeather, stepWeather } = await import('./biomes.js');
  await import('./rig/enemies.js');
  const { hasCharacter } = await import('./rig/rig.js');
  const wrap = document.createElement('div');
  wrap.id = 'biomes';
  for (const region of Object.keys(BIOMES)) {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.region = region;
    for (const zone of [1, 8, 13, 18, 20]) {
      const W = 150, H = 112, groundY = H - 16;
      const sc = sceneFor({ planet: 'p1', region, zone: 'z' + zone, zoneIndex: zone });
      const c = document.createElement('canvas');
      c.width = W * 3;
      c.height = H * 3;
      c.title = `${sc.biome.name} Zone ${zone}`;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(3, 0, 0, 3, 0, 0);
      const t = zone * 0.7;
      drawBiome(ctx, W, H, groundY, zone * 37, t, sc);
      let wl = [];
      for (let i = 0; i < 40; i++) { spawnWeather(wl, sc, W, groundY, 0.1); wl.forEach((p) => { p.x += p.vx * 0.1; p.y += p.vy * 0.1; }); }
      wl = stepWeather(ctx, wl, 0, t);
      const boss = zone === 20;
      const enemy = getRig(enemyRigId(sc, { boss, section: sc.stage }, hasCharacter));
      const hero = getRig('soldier');
      const draw = (f, x, flip, s = 1) => {
        ctx.save();
        ctx.translate(x, groundY);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(f.img, -f.ax * s, -f.ay * s, f.w * s, f.h * s);
        ctx.restore();
      };
      draw(hero.idle[0], 30, false);
      draw(enemy.idle[0], boss ? 112 : 118, true, boss ? 2 : 1);
      if (boss) { ctx.fillStyle = 'rgba(255,40,80,0.1)'; ctx.fillRect(0, 0, W, H); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.fillText(`${sc.biome.name} Z${zone}`, 6, 14);
      row.appendChild(c);
    }
    wrap.appendChild(row);
  }
  out.appendChild(wrap);
}

// Lade- und Spezialposen der Gegner
{
  await import('./rig/enemies.js');
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'poses';
  row.style.background = '#2a2030';
  for (const id of ['raiderHeavy', 'crystalBrute', 'hiveQueen', 'emberLord', 'warforge', 'bogCrawler']) {
    const a = getRig(id);
    for (const f of [a.idle[0], a.charge[0], a.charge[1], a.special[1], a.special[2]]) {
      const c = document.createElement('canvas');
      c.width = f.w * 4; c.height = f.h * 4; c.title = id;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, c.width, c.height);
      row.appendChild(c);
    }
  }
  out.appendChild(row);
}

// Kernfresser
{
  await import('./rig/devourer.js');
  const { DEVOURER_ENEMY_IDS } = await import('./rig/devourer.js');
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'devourer';
  row.style.background = '#14091c';
  for (const id of DEVOURER_ENEMY_IDS) {
    const a = getRig(id);
    for (const f of [a.idle[0], a.attack[1], a.charge[1]]) {
      const c = document.createElement('canvas');
      c.width = f.w * 5; c.height = f.h * 5; c.title = id;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, c.width, c.height);
      row.appendChild(c);
    }
  }
  out.appendChild(row);
}

// Purge-Brut und Symbole
{
  await import('./rig/purge.js');
  const { PURGE_ENEMY_IDS } = await import('./rig/purge.js');
  const { iconCanvas, ICON_IDS } = await import('./icons.js');
  const row = document.createElement('div');
  row.className = 'row';
  row.id = 'purge';
  row.style.background = '#1c1030';
  for (const id of PURGE_ENEMY_IDS) {
    const a = getRig(id);
    for (const f of [a.idle[0], a.attack[1], a.charge[1]]) {
      const c = document.createElement('canvas');
      c.width = f.w * 5; c.height = f.h * 5; c.title = id;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, c.width, c.height);
      row.appendChild(c);
    }
  }
  out.appendChild(row);
  const ir = document.createElement('div');
  ir.className = 'row';
  ir.id = 'purge-icons';
  ir.style.background = '#1c1030';
  for (const id of ICON_IDS) {
    const ic = iconCanvas(id);
    const c = document.createElement('canvas');
    c.width = ic.width * 8; c.height = ic.height * 8; c.title = id;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ic, 0, 0, c.width, c.height);
    ir.appendChild(c);
  }
  out.appendChild(ir);
}

// Basis-Stufen und Überfall (Gewonnen/Verloren)
{
  const { BIOMES, sceneFor, drawBiome } = await import('./biomes.js');
  const { drawBase, startRaid, drawRaid } = await import('./baseScene.js');
  const wrap = document.createElement('div');
  wrap.id = 'base';
  const mk = (tier, raidOpts, tAt, label) => {
    const W = 200, H = 112, groundY = H - 16;
    const c = document.createElement('canvas');
    c.width = W * 4; c.height = H * 4; c.title = label;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(4, 0, 0, 4, 0, 0);
    const sc = sceneFor({ planet: 'p1', region: 'r1', zone: 'z3', zoneIndex: 3 });
    drawBiome(ctx, W + 2, H + 2, groundY, 40, 1, sc);
    const chars = ['soldier', 'guardian', 'sniper', 'medic', 'hunter', 'engineer'].map((classId, i) => ({ id: 'c' + i, classId, origin: ['terran', 'android', 'xeno', 'pirate', 'order', 'helix', 'guild', 'militia', 'syndicate'][i], traits: [] }));
    let bd = drawBase(ctx, tier, groundY);
    if (raidOpts) {
      const raid = startRaid(raidOpts, chars, tier === 'fortress' ? 12 : 6, 5);
      const burst = () => {};
      for (let t = 0; t < tAt; t += 0.05) {
        ctx.setTransform(4, 0, 0, 4, 0, 0);
        if (t + 0.05 >= tAt) { drawBiome(ctx, W + 2, H + 2, groundY, 40, 1, sc); bd = drawBase(ctx, tier, groundY, { glowRed: raid.hit ?? 0 }); }
        drawRaid(ctx, raid, 0.05, { W, groundY, posts: bd.posts, right: bd.right, burst });
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.font = '14px monospace'; ctx.fillText(label, 8, 18);
    return c;
  };
  for (const tier of ['camp', 'outpost', 'fortress']) {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.tier = tier;
    row.appendChild(mk(tier, null, 0, tier));
    if (tier !== 'camp') {
      row.appendChild(mk(tier, { won: true, faction: 'rust', defenders: 6 }, 4.2, tier + ' abgewehrt'));
      row.appendChild(mk(tier, { won: false, faction: 'iron', defenders: 3 }, 6.5, tier + ' überrannt'));
    }
    wrap.appendChild(row);
  }
  out.appendChild(wrap);
}
