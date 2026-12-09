// Entwickler-Vorschau aller Figuren und Animationen: /preview.html
import { getRig, CHARACTERS, VARIANTS, rigFor } from './rig/rig.js';
import { getPortrait } from './rig/portraits.js';

const out = document.getElementById('out');
const S = 5;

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
