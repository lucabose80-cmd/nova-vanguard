import { useEffect, useRef } from 'react';
import { startLoop } from './sceneLoop.js';
import { teamMembers } from '../game/engine.js';
import { bez, stationFor } from './space/spaceCombatFx.js';
import { layoutFleets, ZONE_H, MIN_W, SHIP_IMAGES, foeImg, FOE_W, terranImg } from './space/spaceLayout.js';

// Raumkampf-Szene: zeigt den laufenden Kampf als Schiffsgefecht im Orbit. Die Spiellogik bleibt unverändert,
// Gegner und Trefferpunkte kommen aus game.battle. Keine Charaktere im Bild (Owner-Vorgabe): die Klassen der Truppe
// lösen unsichtbar Bordsysteme (Railgun, Salve, Schildstoß ...) aus.
// Eigene Verbände: je Hauptschiff (Kreuzertyp) passende Begleitschiffe, die aus dem Hauptschiff starten und zurückkehren.
const H = ZONE_H; // logische Höhe der Kampfzone (MIN_W: darauf passt Verband + Gegner, auch hochkant am Handy)
const BASE = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
const TEAM = '#ff3b4a';
const SH = '#4fd8ff';
const EN = '#ffae3a';
const R = (a, b) => a + Math.random() * (b - a);
const MAX_CREW = 6; // höchstens so viele Bordsysteme gleichzeitig
const DEFAULT_FLEET = [{ type: 'line' }];

export default function SpaceCombat({ game, fleet = DEFAULT_FLEET, short = false }) {
  const fleetKey = JSON.stringify(fleet);
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const cx = canvas.getContext('2d');
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const IM = {};
    for (const k of SHIP_IMAGES) {
      const i = new Image();
      i.src = `${BASE}art/h2/raumschiff-${k}.webp`;
      IM[k] = i;
    }
    // Gegnerschiffe (und Fraktionsschiffe) werden erst beim ersten Bedarf geladen
    const need = (k) => { if (!IM[k]) { const i = new Image(); i.onerror = () => { if (terranImg(k) !== k) IM[k] = need(terranImg(k)); }; i.src = `${BASE}art/h2/raumschiff-${k}.webp`; IM[k] = i; } return IM[k]; };
    const ok = (k) => { const i = need(k); return i.complete && i.naturalWidth > 0; };
    let W = 390;
    let scale = 1;
    let VH = H; // sichtbare logische Höhe (hochkant größer als H, die Zone wird mittig gesetzt)
    let oy = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = wrap.getBoundingClientRect();
      const dw = Math.max(1, Math.round(rect.width * dpr));
      const dh = Math.max(1, Math.round(rect.height * dpr));
      canvas.width = dw;
      canvas.height = dh;
      scale = Math.min(dh / H, dw / MIN_W);
      W = dw / scale;
      VH = dh / scale;
      oy = Math.max(0, (VH - H) / 2);
      const l = layoutFleets(W, fleet, { short });
      me.forEach((s, i) => { const o = l[i]; s.w = o.w; if (s.role === 'flag') { s.x = o.x; s.y = o.y; } else { s.sx = o.sx; s.sy = o.sy; } });
    };

    const me = layoutFleets(W, fleet, { short });
    // Begleiter starten aus dem Hauptschiff: erst angedockt, dann im Wechsel Einsatz - Rückkehr - Start
    me.forEach((s, i) => { if (s.role === 'esc') { s.state = 'docked'; s.tm = 0.3 + i * 0.45; s.sc = 0.3; s.al = 0; const f = me.find((x) => x.role === 'flag' && x.fleet === s.fleet); s.x = f.x; s.y = f.y; } else { s.sc = 1; s.al = 1; } });
    const flagOf = (s) => me.find((x) => x.role === 'flag' && x.fleet === s.fleet);
    const seen = (s) => s.role === 'flag' || (s.state === 'out' && s.sc > 0.7);
    const visible = () => me.filter(seen);
    const flags = () => me.filter((x) => x.role === 'flag');
    const escs = () => { const e = me.filter((x) => x.role === 'esc' && x.msl && seen(x)); return e.length ? e : visible(); };
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let foe = null;
    let fx = [];
        let t = 0;
    let gunT = 0;
    let mslT = 1;
    let shield = 1;
    let hull = 1;
    let lastKey = '';
    let lastHp = 0;
    const stars = Array.from({ length: 60 }, () => [R(0, 600), R(0, H), R(0.3, 1.2)]);
    const crewTimers = {};

    const h = (s) => (ok(s.img) ? (s.w * IM[s.img].naturalHeight) / IM[s.img].naturalWidth : s.w * 0.4);
    const shipPt = (s, u, v) => [s.x + u * s.w * (s.sc ?? 1), s.y + v * h(s) * (s.sc ?? 1) + Math.sin(t * 1.3 + s.ph) * 3];
    const hangarPt = (f) => [f.x + f.hangar[0] * f.w, f.y + f.hangar[1] * h(f)];
    const hitPt = () => [foe.x + R(-0.3, 0.3) * foe.w, foe.y + R(-0.2, 0.2) * h(foe) + Math.sin(t * 1.1 + foe.ph) * 3];
    const spark = (x, y, c, n = 8) => { for (let i = 0; i < (reduce ? 3 : n); i++) { const a = R(0, 6.28); const v = R(40, 120); fx.push({ k: 'deb', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: R(0.2, 0.45), c, r: R(0.8, 1.8) }); } };
    const boom = (x, y, s) => {
      fx.push({ k: 'ring', x, y, r: 4, s, l: 1 });
      for (let i = 0; i < (reduce ? 8 : 26); i++) { const a = R(0, 6.28); const v = R(30, 140) * s; fx.push({ k: 'deb', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: R(0.6, 1.3), c: Math.random() < 0.5 ? '#ffcf6a' : '#ff6a3a', r: R(1, 3) }); }
    };
    const laser = (s, g, c, wd) => { if (!foe || foe.dead || foe.x > W) return; const a = shipPt(s, g[0], g[1]); const b = hitPt(); fx.push({ k: 'beam', a, b, c, wd, l: 0.24, L: 0.24 }); spark(b[0], b[1], c); };
    const missile = (s, n = 1) => { for (let i = 0; i < n; i++) fx.push({ k: 'msl', a: shipPt(s, 0.35, 0), delay: i * 0.12, p: 0, sp: R(1.1, 1.5), tr: [], off: [R(40, 90), R(-70, 70)] }); };
    const foeShot = () => { const s = pick(visible()); fx.push({ k: 'bolt', a: [foe.x - foe.w * 0.42, foe.y + R(-0.1, 0.1) * h(foe)], b: shipPt(s, R(-0.1, 0.35), R(-0.2, 0.2)), p: 0, s }); };

    const stationFx = {
      pulse: () => { shield = 1; for (const s of flags()) fx.push({ k: 'pulse', s, l: 0.7 }); },
      rail: () => { if (!foe || foe.dead) return; const a = shipPt(pick(flags()), 0.55, -0.05); const b = hitPt(); fx.push({ k: 'beam', a, b, c: '#fff', wd: 6, l: 0.45, L: 0.45 }); boom(b[0], b[1], 0.4); },
      salvo: () => { for (const e of escs()) missile(e, 4); },
      burst: () => { const f = pick(flags()); for (let i = 0; i < 5; i++) setTimeout(() => laser(f, f.guns[i % f.guns.length], '#ffd27a', 3), i * 90); },
      fighters: () => { if (!foe || foe.dead) return; for (let i = 0; i < 3; i++) fx.push({ k: 'jet', a: shipPt(pick(flags()), 0.4, 0), p: -i * 0.15, sp: 0.8, y: R(-50, 50), l: 9 }); },
      repair: () => { hull = Math.min(1, hull + 0.3); for (const s of visible()) spark(...shipPt(s, R(-0.2, 0.3), 0), '#7ee08a', 6); },
    };

    const spawnFoe = (e) => {
      const big = !!e.boss;
      const img = foeImg(e.sprite, big);
      const w0 = big ? FOE_W.boss : FOE_W[img.endsWith('large') ? 'large' : 'small'];
      const w = Math.min(w0, Math.max(100, W - 198)); // am schmalen Handy nicht in den eigenen Verband ragen
      need(img);
      foe = { img, x: W + 120, tx: Math.max(W - w * 0.5 - 12, 220), y: big ? 150 : R(110, 190), w, ph: R(0, 6), cd: 1, flash: 0, dead: false, big, name: e.name };
    };
    const killFoe = () => { if (!foe || foe.dead) return; foe.dead = true; boom(foe.x, foe.y, foe.big ? 1.6 : 1.1); };

    const crewFire = (id) => {
      const m = teamMembers(gameRef.current).find((c) => c.id === id);
      if (!m) return;
      const st = stationFor(m.classId);
      const ct = crewTimers[id] ?? (crewTimers[id] = { c: R(1, st.cd * 0.6), idle: 0 });
      if (ct.c > 0) return;
      ct.c = st.cd; ct.idle = 0;
      stationFx[st.fx]();
    };

    const dot = (x, y, r, c, a) => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); cx.globalAlpha = a; cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 6.28); cx.fill(); cx.globalAlpha = 1; };
    const line = (a, b) => { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); };

    const step = (dt) => {
      t += dt;
      const g = gameRef.current;
      const b = g.battle;
      const e = b.enemy;
      // Gegner aus dem echten Kampf: neuer Gegner = neues Schiff, Gegner besiegt = Explosion
      const key = `${e.name}|${e.maxHp}|${e.boss ? 1 : 0}`;
      const away = b.spawnIn > 0 || b.recoverIn > 0 || e.hp <= 0;
      if (!foe && !away) spawnFoe(e);
      else if (foe && !foe.dead && (key !== lastKey || e.hp > lastHp * 1.05 + 1) && lastKey) { killFoe(); }
      else if (foe && !foe.dead && away) killFoe();
      if (foe && foe.dead) { foe.gone = (foe.gone ?? 0) + dt; if (foe.gone > 0.9) foe = null; }
      if (foe && !foe.dead) foe.ratio = Math.max(0, Math.min(1, e.hp / (e.maxHp || 1)));
      lastKey = key; lastHp = e.hp;
      if (foe) { foe.x += (foe.tx - foe.x) * Math.min(1, dt * 1.6); foe.flash = Math.max(0, foe.flash - dt); }
      // Eigene Schiffe feuern. Der Gegner verliert dabei nur sichtbar Treffer, die echten Zahlen kommen aus dem Spiel.
      gunT -= dt;
      if (gunT <= 0) { gunT = 0.32; const s = pick(visible()); laser(s, s.guns[Math.floor(R(0, s.guns.length))], TEAM, 2); }
      mslT -= dt;
      if (mslT <= 0 && foe && !foe.dead) { mslT = R(1.4, 2.6); missile(pick(escs())); }
      if (foe && !foe.dead && foe.x < W + 10) { foe.cd -= dt; if (foe.cd <= 0) { foe.cd = foe.big ? 0.45 : 0.7; foeShot(); } }
      shield = Math.min(1, shield + dt * 0.04);
      hull = Math.min(1, hull + dt * 0.01);
      // Crew-Stationen laufen von selbst, Tippen löst früher aus
      for (const m of teamMembers(g).slice(0, MAX_CREW)) {
        const st = stationFor(m.classId);
        const ct = crewTimers[m.id] ?? (crewTimers[m.id] = { c: R(1, st.cd * 0.6), idle: 0 });
        if (ct.c > 0) ct.c = Math.max(0, ct.c - dt); else { ct.idle += dt; if (ct.idle > 0.5 && foe && !foe.dead) crewFire(m.id); }
      }
      for (const f of fx) {
        if (f.l != null) f.l -= dt;
        if (f.k === 'deb') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; }
        if (f.k === 'ring') f.r += dt * 120 * f.s;
        if (f.k === 'msl') {
          if (f.delay > 0) { f.delay -= dt; continue; }
          if (!foe || foe.dead) { f.l = 0; continue; }
          if (!f.b) f.b = hitPt();
          f.p += dt * f.sp;
          const q = bez(f.a, [f.a[0] + f.off[0], f.a[1] + f.off[1]], f.b, Math.min(1, f.p));
          f.x = q[0]; f.y = q[1]; f.tr.push([q[0], q[1], 0.5]);
          if (f.p >= 1) { f.l = 0; boom(f.b[0], f.b[1], 0.35); if (foe) foe.flash = 0.12; }
        }
        if (f.k === 'bolt') { f.p += dt * 1.6; if (f.p >= 1) { f.l = 0; if (f.s.role === 'flag' && shield > 0.05) { shield = Math.max(0, shield - 0.06); fx.push({ k: 'ripple', s: f.s, x: f.b[0], y: f.b[1], l: 0.5 }); } else { hull = Math.max(0.1, hull - 0.04); spark(f.b[0], f.b[1], EN); f.s.flash = 0.12; } } }
        if (f.k === 'jet') { f.p += dt * f.sp; if (foe && !foe.dead && f.p > 0) { const q = bez(f.a, [(f.a[0] + foe.x) / 2, f.a[1] + f.y], [foe.x, foe.y], Math.min(1, f.p)); f.x = q[0]; f.y = q[1]; if (f.p >= 1) { f.l = 0; boom(foe.x, foe.y, 0.3); } } else if (f.p > 0) f.l = 0; }
        if (f.tr) for (const p of f.tr) p[2] -= dt;
      }
      fx = fx.filter((f) => f.l == null || f.l > 0);
      for (const s of me) {
        s.flash = Math.max(0, (s.flash || 0) - dt);
        if (s.role !== 'esc') continue;
        const f = flagOf(s);
        const hp = hangarPt(f);
        let tx = f.x + s.sx + Math.sin(t * 0.7 + s.ph) * 4;
        let ty = f.y + s.sy + Math.cos(t * 0.9 + s.ph) * 3;
        s.tm -= dt;
        if (s.state === 'docked') {
          s.x = hp[0]; s.y = hp[1]; s.sc = 0.3; s.al = 0;
          if (s.tm <= 0) { s.state = 'out'; s.tm = R(7, 11); fx.push({ k: 'deb', x: hp[0], y: hp[1], vx: 0, vy: 0, l: 0.5, c: '#ffd27a', r: 7 }); }
        } else if (s.state === 'out') {
          s.sc += (1 - s.sc) * Math.min(1, dt * 2.2); s.al = Math.min(1, s.al + dt * 3);
          if (s.tm <= 0) { s.state = 'return'; s.tm = 4; }
        } else {
          tx = hp[0]; ty = hp[1]; s.sc += (0.3 - s.sc) * Math.min(1, dt * 1.6);
          if (Math.hypot(s.x - hp[0], s.y - hp[1]) < 9 || s.tm <= 0) { s.state = 'docked'; s.tm = R(1, 2); fx.push({ k: 'deb', x: hp[0], y: hp[1], vx: 0, vy: 0, l: 0.4, c: '#ffd27a', r: 6 }); }
        }
        if (s.state !== 'docked') { const e = Math.min(1, dt * (s.state === 'return' ? 1.8 : 2.4)); s.x += (tx - s.x) * e; s.y += (ty - s.y) * e; if (s.state === 'return') s.al = Math.max(0.25, s.al - dt * 0.5); }
      }
    };

    const drawShip = (s, flip, flash, tilt, back) => {
      const sc = s.sc ?? 1;
      if (s.role === 'esc' && s.state === 'docked') return [s.y, h(s) * sc];
      const ww = s.w * sc;
      const hh = h(s) * sc;
      const y = s.y + Math.sin(t * 1.3 + (s.ph || 0)) * 3;
      cx.save(); cx.globalAlpha = s.al ?? 1; cx.translate(s.x, y); cx.rotate(tilt ?? Math.sin(t * 0.9 + (s.ph || 0)) * 0.025); if (flip) cx.scale(-1, 1);
      cx.globalCompositeOperation = 'lighter';
      const ex = back ? ww * 0.47 : -ww * 0.5; const len = (10 + Math.sin(t * 30 + (s.ph || 0)) * 3) * Math.min(1, 0.5 + ww / 120);
      const gr = cx.createLinearGradient(ex, 0, back ? ex + len * 2 : ex - len * 2, 0); gr.addColorStop(0, back ? '#ffb060' : '#ff6070'); gr.addColorStop(1, 'transparent');
      cx.fillStyle = gr; cx.beginPath(); cx.ellipse(back ? ex + len * 0.6 : ex - len * 0.6, hh * 0.05, len, hh * 0.09, 0, 0, 6.28); cx.fill();
      cx.globalCompositeOperation = 'source-over';
      if (ok(s.img)) {
        cx.drawImage(IM[s.img], -ww / 2, -hh / 2, ww, hh);
        if (flash > 0) { cx.globalAlpha = flash * 5; cx.globalCompositeOperation = 'lighter'; cx.drawImage(IM[s.img], -ww / 2, -hh / 2, ww, hh); cx.globalCompositeOperation = 'source-over'; }
      }
      cx.restore();
      return [y, hh];
    };

    const draw = () => {
      cx.setTransform(scale, 0, 0, scale, 0, oy * scale);
      cx.fillStyle = '#0a0d18'; cx.fillRect(0, -oy, W, VH + 1);
      if (ok('bg')) { const bg = IM.bg; const bh = Math.max(H, VH); const bw = (bh * bg.naturalWidth) / bg.naturalHeight; const off = (t * 6) % bw; for (let x = -off; x < W; x += bw) cx.drawImage(bg, x, -oy, bw, bh); }
      cx.fillStyle = '#fff';
      for (const s of stars) { const x = (s[0] - t * s[2] * 14 + 6000) % W; cx.globalAlpha = 0.35 + s[2] * 0.4; cx.fillRect(x, s[1], s[2], s[2]); }
      cx.globalAlpha = 1; cx.fillStyle = 'rgba(5,8,18,.25)'; cx.fillRect(0, -oy, W, VH + 1);
      if (foe && !foe.dead) {
        drawShip({ img: foe.img, x: foe.x, y: foe.y, w: foe.w, ph: foe.ph }, 1, foe.flash, Math.sin(t * 0.8 + foe.ph) * 0.03, false);
        const bw2 = 70; const bx = foe.x - bw2 / 2; const by = foe.y - h(foe) / 2 - 12;
        cx.fillStyle = '#000a'; cx.fillRect(bx, by, bw2, 5); cx.fillStyle = EN; cx.fillRect(bx, by, bw2 * (foe.ratio ?? 1), 5);
      }
      for (const s of me) {
        const [y, hh] = drawShip(s, 0, s.flash || 0);
        if (s.role === 'flag' && shield > 0.02) {
          cx.save(); cx.globalCompositeOperation = 'lighter';
          const rx = s.w * 0.62; const ry = hh * 0.95;
          const g = cx.createRadialGradient(s.x, y, ry * 0.3, s.x, y, rx); g.addColorStop(0, 'transparent'); g.addColorStop(0.85, `rgba(79,216,255,${0.05 * shield})`); g.addColorStop(1, `rgba(79,216,255,${0.22 * shield})`);
          cx.fillStyle = g; cx.beginPath(); cx.ellipse(s.x + 4, y, rx, ry, 0, 0, 6.28); cx.fill();
          cx.strokeStyle = `rgba(140,235,255,${0.18 * shield})`; cx.lineWidth = 1; cx.stroke(); cx.restore();
        }
      }
      cx.save(); cx.globalCompositeOperation = 'lighter';
      for (const f of fx) {
        if (f.k === 'beam') { const a = f.l / f.L; cx.strokeStyle = f.c; cx.globalAlpha = a * 0.35; cx.lineWidth = f.wd * 4; line(f.a, f.b); cx.globalAlpha = a; cx.lineWidth = f.wd; line(f.a, f.b); cx.strokeStyle = '#fff'; cx.lineWidth = f.wd * 0.4; line(f.a, f.b); cx.globalAlpha = 1; dot(f.a[0], f.a[1], f.wd * 2.5, f.c, a); }
        if (f.k === 'msl' && f.x != null) { for (const p of f.tr) if (p[2] > 0) dot(p[0], p[1], 2 + (0.5 - p[2]) * 6, '#a0a0b0', p[2] * 0.35); dot(f.x, f.y, 3, '#ffcf6a', 1); dot(f.x, f.y, 7, '#ff7a30', 0.4); }
        if (f.k === 'jet' && f.x != null && f.p > 0) { dot(f.x, f.y, 4, '#fff', 1); dot(f.x, f.y, 9, TEAM, 0.5); }
        if (f.k === 'bolt') { const q = [f.a[0] + (f.b[0] - f.a[0]) * f.p, f.a[1] + (f.b[1] - f.a[1]) * f.p]; const d = [f.b[0] - f.a[0], f.b[1] - f.a[1]]; const L = Math.hypot(d[0], d[1]) || 1; cx.strokeStyle = EN; cx.lineWidth = 2.5; cx.globalAlpha = 0.9; line(q, [q[0] - (d[0] / L) * 14, q[1] - (d[1] / L) * 14]); cx.globalAlpha = 1; dot(q[0], q[1], 5, EN, 0.5); }
        if (f.k === 'ripple') { const s = f.s; const hh = h(s); const y = s.y + Math.sin(t * 1.3 + s.ph) * 3; const a = f.l / 0.5; const ang = Math.atan2((f.y - y) / (hh * 0.95), (f.x - s.x - 4) / (s.w * 0.62)); cx.strokeStyle = SH; cx.lineWidth = 3 * a; cx.globalAlpha = a; cx.beginPath(); cx.ellipse(s.x + 4, y, s.w * 0.62, hh * 0.95, 0, ang - 0.5, ang + 0.5); cx.stroke(); dot(s.x + 4 + Math.cos(ang) * s.w * 0.62, y + Math.sin(ang) * hh * 0.95, 10 * (1.4 - a), '#bff4ff', a * 0.8); cx.globalAlpha = 1; }
        if (f.k === 'pulse') { const s = f.s; const hh = h(s); const y = s.y + Math.sin(t * 1.3 + s.ph) * 3; const a = f.l / 0.7; const k = 1 + (1 - a) * 0.25; cx.strokeStyle = SH; cx.lineWidth = 4 * a; cx.globalAlpha = a; cx.beginPath(); cx.ellipse(s.x + 4, y, s.w * 0.62 * k, hh * 0.95 * k, 0, 0, 6.28); cx.stroke(); cx.globalAlpha = 1; }
        if (f.k === 'deb') dot(f.x, f.y, f.r, f.c, Math.min(1, f.l * 2));
        if (f.k === 'ring') { const a = f.l; cx.strokeStyle = '#ffcf6a'; cx.globalAlpha = a; cx.lineWidth = 3 * a; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.28); cx.stroke(); dot(f.x, f.y, f.r * 0.7, '#ff8a3a', a * 0.6); cx.globalAlpha = 1; }
      }
      cx.restore();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    let prev = 0;
    const stop = startLoop((now) => { const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016); prev = now; step(dt); draw(); });
    return () => { stop(); ro.disconnect(); };
  }, [fleetKey, short]);

  const b = game.battle;
  return (
    <div className="pixel-scene space-scene" ref={wrapRef}>
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} aria-label="Raumkampf im Orbit" />
      {b.enemy.boss && <div className="boss-callout space-boss">BOSS</div>}
    </div>
  );
}
