// Schaukasten (/galerie.html): alle Fraktionsfiguren, alle Fahrzeuge und alle Klasseneffekte einzeln ansehen.
import { ORIGINS, SUBCLASSES } from '../game/data.js';
import { hdReady, hdFigureLoaded, hdLoadFigure, hdFigureIds, hdVehicle, hdVehicleIds, drawHdFigure, drawHdBg, drawHdVehicle, hdVehicleGeom, hdPoint, hdShadow, HD_SIZE } from '../pixel/hd/hdScene.js';
import { setTheme, FACTION_HUE, T } from '../pixel/hd/theme.js';
import { createCfx, cfxFire, cfxStep, cfxDraw, cfxAmbient, cfxBack, cfxDomeHit, cfxVehicle } from '../pixel/hd/classFx.js';

const $ = (id) => document.getElementById(id);
const ORIG = Object.keys(ORIGINS);
const CLS = Object.keys(SUBCLASSES);
const VEHN = { transport: 'Transporter', walker: 'Läufer', scout: 'Späher-Gleiter', bunker: 'Bunker-Panzer', striker: 'Sturm-Läufer', titan: 'Titan', bike: 'Bike', artillery: 'Artillerie', stomper: 'Stampfer', prism: 'Prisma-Panzer', miner: 'Bohrer', medevac: 'Sanitäts-Gleiter', gunship: 'Kampfhubschrauber', carrier: 'Träger', dropship: 'Truppenschiff' };
const HOVER = new Set(['scout', 'medevac', 'gunship', 'carrier', 'dropship']);
const st = { tab: 'fig', fac: 'terran', cls: 'shieldbearer', auto: true, veh: 'walker' };
const idOf = (o, c) => (o === 'terran' ? c : `${o}-${c}`);

const tabs = [['fig', 'Figuren'], ['veh', 'Fahrzeuge'], ['combo', 'Mit Truppe'], ['fx', 'Effekte']];
function chips(el, list, cur, fn) {
  el.innerHTML = '';
  for (const [k, label] of list) {
    const b = document.createElement('button');
    b.textContent = label; b.className = k === cur ? 'on' : '';
    b.onclick = () => fn(k);
    el.appendChild(b);
  }
}
function ui() {
  chips($('tabs'), tabs, st.tab, (k) => { st.tab = k; ui(); build(); });
  const facs = ORIG.map((o) => [o, ORIGINS[o].short]);
  $('opts').innerHTML = $('opts2').innerHTML = '';
  if (st.tab !== 'veh') chips($('opts'), facs, st.fac, (k) => { st.fac = k; ui(); build(); });
  if (st.tab === 'fx') chips($('opts2'), [['all', 'Alle'], ['wall', 'Schildwall'], ['barrier', 'Barriere'], ...CLS.map((c) => [c, SUBCLASSES[c].name])], st.cls, (k) => { st.cls = k; ui(); build(); });
  if (st.tab === 'combo') chips($('opts2'), Object.keys(VEHN).map((k) => [k, VEHN[k]]), st.veh, (k) => { st.veh = k; ui(); build(); });
  $('hint').textContent = st.tab === 'combo' ? 'So steht ein Fahrzeug im Kampf hinter dem Trupp (Fraktion oben, Fahrzeug in Zeile 2). Tippe die Bühne für einen Schuss.' : st.tab === 'fig' ? 'Tippe eine Figur: Angriff und Treffer. Alle 12 Klassen der gewählten Fraktion.' : st.tab === 'veh' ? 'Alle Fahrzeuge groß. Tippe ein Fahrzeug für einen Schuss.' : 'Effekte werden in Fraktionsfarbe gezeichnet (z. B. Legion rot). Zeile 2: Klasse wählen, tippe die Bühne für einen Schuss.';
}

let cards = [];
const stage = $('sc'); const sctx = stage.getContext('2d');
const cfx = createCfx();
let shake = 0;
const W = 372, H = 372, GY = 340;
const loaded = {};
async function need(ids) { await Promise.all(ids.map((i) => hdLoadFigure(i))); }

function build() {
  cards = [];
  const grid = $('grid');
  grid.className = st.tab === 'veh' ? 'veh' : '';
  const onStage = st.tab === 'fx' || st.tab === 'combo';
  grid.style.display = onStage ? 'none' : 'grid';
  $('stage').style.display = onStage ? 'block' : 'none';
  grid.innerHTML = '';
  setTheme(st.fac);
  if (st.tab === 'fig') {
    for (const c of CLS) {
      const id = idOf(st.fac, c);
      const card = document.createElement('div'); card.className = 'card';
      const cv = document.createElement('canvas'); cv.width = 150; cv.height = 170;
      const lab = document.createElement('div'); lab.textContent = SUBCLASSES[c].name;
      card.append(cv, lab); grid.appendChild(card);
      const o = { cv, id, t0: performance.now(), kind: 'fig', poke: -9 };
      cv.onclick = () => { o.poke = performance.now(); };
      cards.push(o);
      need([id]);
    }
  } else if (st.tab === 'veh') {
    for (const id of hdVehicleIds()) {
      const card = document.createElement('div'); card.className = 'card';
      const cv = document.createElement('canvas'); cv.width = 300; cv.height = 150;
      const lab = document.createElement('div'); lab.textContent = VEHN[id] ?? id;
      card.append(cv, lab); grid.appendChild(card);
      const o = { cv, id, kind: 'veh', poke: -9 };
      cv.onclick = () => { o.poke = performance.now(); };
      cards.push(o);
    }
  } else if (st.tab === 'combo') {
    comboSetup();
  } else {
    fxSetup();
  }
}

// ---- Effekte-Bühne ----
let fxTeam = [];
let nextShot = 0;
const enemy = { x: 272, y: GY - 6 };
const enemyX = () => (st.tab === 'combo' ? 236 : enemy.x);
async function fxSetup() {
  setTheme(st.fac);
  const ids = st.cls === 'all' ? CLS : st.cls === 'wall' ? ['shieldbearer', 'colossus', 'marksman', 'fieldmedic'] : st.cls === 'barrier' ? ['vanguard', 'marksman', 'shieldbearer'] : [st.cls];
  await need(ids.map((c) => idOf(st.fac, c)));
  const n = ids.length;
    fxTeam = ids.map((c, i) => ({ cls: c, id: idOf(st.fac, c), x: 50 + (n === 1 ? 60 : i * 44), y: GY - (i % 2 ? 0 : 3) - (c === 'jetpack' ? 22 : 0), ground: GY - (i % 2 ? 0 : 3), fly: c === 'jetpack' ? 22 : 0, ph: i * 1.7 }));
  if (st.cls === 'all') { // zwei Reihen, damit 12 Figuren Platz haben
    fxTeam.forEach((m, i) => { const row = i % 2; m.x = 22 + Math.floor(i / 2) * 36; m.ground = GY - row * 9; m.y = m.ground - (m.cls === 'jetpack' ? 22 : 0); });
  }
  nextShot = 0;
}
// ---- Fahrzeug mit Truppe (wie im Kampf: Fahrzeug hinter dem Trupp) ----
async function comboSetup() {
  setTheme(st.fac);
  const ids = ['shieldbearer', 'vanguard', 'marksman', 'fieldmedic', 'jetpack'];
  await need(ids.map((c) => idOf(st.fac, c)));
  hdVehicle(st.veh);
  fxTeam = ids.map((c, i) => ({ cls: c, id: idOf(st.fac, c), x: 100 + i * 25, y: GY - (c === 'jetpack' ? 20 : 0), ground: GY, fly: c === 'jetpack' ? 20 : 0, ph: i * 1.7 }));
  nextShot = 0;
}
function shootVehicle() {
  const v = hdVehicle(st.veh);
  if (!v) return;
  const hover = HOVER.has(st.veh);
  const vy = hover ? GY - 7 - 26 : GY - 7;
  const gm = hdVehicleGeom(st.veh, v, 46, vy, { hover });
  const res = cfxVehicle(cfx, { id: st.veh, x: 46, y: vy, mx: gm.mx, my: gm.my, tx: enemyX() - 12, ty: enemy.y - 24, groundY: GY, boss: false, size: HD_SIZE.crew, team: fxTeam.map((o) => ({ x: o.x, y: o.y })) });
  shake = Math.max(shake, res.shake);
  vAtk = performance.now();
}
let vAtk = -9e9;
function shoot() {
  if (st.tab === 'combo') setTimeout(shootVehicle, 250);
  const hp = (m, w) => hdPoint(m.id, w, m.x, m.y, HD_SIZE.crew);
  fxTeam.forEach((m, i) => {
    m.atk = performance.now() + i * 90;
    setTimeout(() => {
      const mz = hp(m, 'muzzle'), hn = hp(m, 'hand'), ct = hp(m, 'center');
      const res = cfxFire(cfx, { cls: m.cls, x: m.x, y: m.y, size: HD_SIZE.crew, mx: mz.x, my: mz.y, hx: hn.x, hy: hn.y, cx: ct.x, cy: ct.y, tx: enemyX() - 12, ty: enemy.y - 24, groundY: GY, boss: false, team: fxTeam.map((o) => ({ x: o.x, y: o.y, cx: o.x, cy: o.y - 22 })) });
      shake = Math.max(shake, res.shake); if (res.stop) cfx.stop = Math.max(cfx.stop, res.stop);
      if (st.tab === 'fx' && st.cls === 'wall') cfxDomeHit(cfx, ambOf());
    }, i * 90);
  });
}
const ambOf = () => fxTeam.map((m) => { const ct = hdPoint(m.id, 'center', m.x, m.y, HD_SIZE.crew), hn = hdPoint(m.id, 'hand', m.x, m.y, HD_SIZE.crew); return { x: m.x, y: m.y, ground: m.ground, fly: m.fly, cls: m.cls, cx: ct.x, cy: ct.y, hx: hn.x, hy: hn.y, size: HD_SIZE.crew }; });
stage.onclick = () => shoot();

function barrier(ctx, t) {
  for (const m of fxTeam) {
    const cx = m.x + 1, cy = m.y - 16;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(11, 20);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, T('rgba(159,224,255,0.1)')); g.addColorStop(1, T('rgba(159,224,255,0.38)'));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = T('#bfeaff'); ctx.lineWidth = 0.7; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(cx, cy, 11, 20, 0, 0, 7); ctx.stroke();
    const a = t * 2.4 + m.x; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(cx, cy, 11, 20, 0, a, a + 0.6); ctx.stroke(); ctx.restore();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (hdReady()) {
    if (st.tab === 'fig') for (const o of cards) {
      const ctx = o.cv.getContext('2d'); ctx.clearRect(0, 0, o.cv.width, o.cv.height);
      if (!hdFigureLoaded(o.id)) continue;
      const g = ctx.createLinearGradient(0, 0, 0, o.cv.height); g.addColorStop(0, '#3b2a20'); g.addColorStop(1, '#6b4a33'); ctx.fillStyle = g; ctx.fillRect(0, 0, o.cv.width, o.cv.height);
      const since = (now - o.poke) / 1000;
      const state = since < 0.4 ? 'attack' : since < 0.7 ? 'hurt' : 'idle';
      const a = since < 0.4 ? since : since < 0.7 ? since - 0.4 : 0;
      const gy = o.cv.height - 20;
      const fly = o.id.endsWith('jetpack') ? 18 : 0;
      hdShadow(ctx, o.cv.width / 2, gy, 34, 1, fly);
      drawHdFigure(ctx, o.id, { x: o.cv.width / 2, y: gy - fly, size: 120, state, a, t, ph: 0 });
    }
    if (st.tab === 'veh') for (const o of cards) {
      const ctx = o.cv.getContext('2d'); ctx.clearRect(0, 0, o.cv.width, o.cv.height);
      const v = hdVehicle(o.id); if (!v) continue;
      const g = ctx.createLinearGradient(0, 0, 0, o.cv.height); g.addColorStop(0, '#4a3524'); g.addColorStop(1, '#7a5638'); ctx.fillStyle = g; ctx.fillRect(0, 0, o.cv.width, o.cv.height);
      const hover = HOVER.has(o.id);
      const since = (now - o.poke) / 1000;
      const kick = since < 0.4 ? Math.exp(-since * 12) : 0;
      ctx.save(); ctx.scale(2.6, 2.6);
      drawHdVehicle(ctx, o.id, v, o.cv.width / 5.2, hover ? 44 + Math.sin(t * 2) * 1.5 : 52, { hover, kick, tilt: hover ? Math.sin(t * 2) * 1.2 : 0 });
      ctx.restore();
    }
    if (st.tab === 'fx' || st.tab === 'combo') {
      const rt = shake > 0 ? 1 : 0; shake = Math.max(0, shake - dt * 2);
      const stopped = cfx.stop > 0; cfx.stop = Math.max(0, cfx.stop - dt);
      const d = stopped ? 0 : dt;
      sctx.save(); sctx.clearRect(0, 0, 744, 744); if (st.tab === 'combo') { sctx.scale(3, 3); sctx.translate(0, -108); } else { sctx.scale(2.4, 2.4); sctx.translate(0, -62); }
      if (rt) sctx.translate((Math.random() - 0.5) * shake * 6, (Math.random() - 0.5) * shake * 6);
      drawHdBg(sctx, W, H, GY, 0);
      if (st.tab === 'combo') {
        const v = hdVehicle(st.veh);
        if (v) {
          const hover = HOVER.has(st.veh);
          const lane = GY - 7;
          const vy = hover ? lane - 26 + Math.sin(t * 2) * 2 : lane;
          drawHdVehicle(sctx, st.veh, v, 46, vy, { hover, kick: Math.exp(-Math.max(0, (now - vAtk) / 1000) * 12), tilt: hover ? Math.sin(t * 2) * 1.2 : 0 });
        }
      }
      if (st.tab === 'fx' && (st.cls === 'wall' || st.cls === 'all')) cfxBack(sctx, cfx, ambOf(), t);
      fxTeam.forEach((m, i) => {
        const since = (now - (m.atk ?? 0)) / 1000;
        const state = since >= 0 && since < 0.4 ? 'attack' : 'idle';
        hdShadow(sctx, m.x + 1, m.ground, m.fly ? 12 : 18, 1, m.fly);
        drawHdFigure(sctx, m.id, { x: m.x, y: m.y, size: HD_SIZE.crew, state, a: since, t, ph: m.ph });
      });
      hdShadow(sctx, enemyX(), enemy.y, 20);
      drawHdFigure(sctx, 'scrapbot', { x: enemyX(), y: enemy.y, size: HD_SIZE.enemy, t, ph: 2.3 });
      if (st.tab === 'fx' && st.cls === 'barrier') barrier(sctx, t);
      cfxAmbient(sctx, cfx, ambOf(), { x: enemyX(), y: enemy.y - 20 }, t, GY);
      cfxDraw(sctx, cfx, GY);
      sctx.restore();
      cfxStep(cfx, d, { shake: (v) => { shake = Math.max(shake, v); }, stop: (v) => { cfx.stop = Math.max(cfx.stop, v); } });
      if (st.auto && now > nextShot && fxTeam.length) { shoot(); nextShot = now + 1600; }
    }
  }
  requestAnimationFrame(frame);
}
hdReady();
ui(); build();
// Fahrzeug-Bilder und alle Fraktionsfiguren vorladen
setTimeout(() => { for (const id of hdVehicleIds()) hdVehicle(id); }, 300);
requestAnimationFrame(frame);
void FACTION_HUE; void hdVehicleGeom; void hdFigureIds; void loaded;
