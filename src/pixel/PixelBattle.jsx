import { useEffect, useRef, useState } from 'react';
import { drawText, shortNum } from './sprites.js';
import { startLoop } from './sceneLoop.js';
import { getRig, rigFor, frameAt, hasCharacter, CHARACTERS } from './rig/rig.js';
import './rig/enemies.js';
import './rig/purge.js';
import './rig/devourer.js';
import { attackInfo, LEAD } from './enemyAttacks.js';
import { sceneFor, drawBiome, enemyRigId, spawnWeather, stepWeather } from './biomes.js';
import { getVehicle } from './rig/vehicles.js';
import { TRANS, vehicleFrame, memberTransition, dustPuff, snapshotCanvas, drawSnapshotWipe } from './vehicleScene.js';
import { collectBonuses } from './bonusFx.js';
import { glow, glowLine } from './softFx.js';
import { bonusFlags, fxBack, fxFront, fxEnemy, fxSky, stepAirBomb, decorateShot, onKill, playEvents } from './bonusScene.js';
import { drawBase, startRaid, drawRaid } from './baseScene.js';
import { baseTier, defenders as baseDefenders } from '../game/base.js';
import { charStats, teamMembers, armyList, SPAWN_DELAY } from '../game/engine.js';
import { hdArtEnabled, hdRegion, hdReady, figFor, figClass, figOrigin, crewFx, enemyFig, drawHdBg, drawHdFigure, hdPoint, hdShield, hdShadow, drawTrap, hdVehicle, hdVehicleGeom, drawHdVehicle, HD_SIZE } from './hd/hdScene.js';
// Schusstakt je Fahrzeug in Sekunden (rein optisch). Jedes Fahrzeug greift sichtbar an; Prisma-Panzer: Dauerstrahl.
const VEH_PERIOD = { gunship: 0.35, dropship: 0.5, carrier: 0.6, bike: 0.45, artillery: 2.1, stomper: 2.6, miner: 1.8, striker: 0.9, titan: 2.2, walker: 1.6, medevac: 1.5, scout: 0.8, transport: 1.1, bunker: 1.5, prism: 1.4 };
import { setTheme } from './hd/theme.js';
import { formation, isFlyingVehicle } from './formation.js';
import { createCfx, cfxFire, cfxStep, cfxDraw, cfxAmbient, cfxBack, cfxDomeHit, cfxBlock, cfxVehicle } from './hd/classFx.js';

// Logische Höhe der Szene in Pixelart-Pixeln. Die Breite ergibt sich aus dem Platz.
const LOGICAL_H = 112;
const MIN_LOGICAL_W = 200;

const ATTACK = {
  soldier: { period: 0.7, kind: 'shot', color: '#ff9e3d', speed: 240 },
  sniper: { period: 1.5, kind: 'beam', color: '#ff3d3d' },
  hunter: { period: 0.9, kind: 'shot', color: '#ff5c3d', speed: 260 },
  engineer: { period: 0.5, kind: 'shot', color: '#ffd24d', speed: 260 },
  guardian: { period: 1.0, kind: 'melee' },
  medic: { period: 1.3, kind: 'heal' },
};

function shadow(ctx, cx, y, w) {
  ctx.fillStyle = '#00000044';
  ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w), 2);
  ctx.fillRect(Math.round(cx - w / 2 + 1), Math.round(y - 1), Math.round(w - 2), 1);
}


function drawFrame(ctx, f, x, y, { flip = false, scale = 1, white = false, alpha = 1 } = {}) {
  if (!f) return;
  const img = white ? f.white : f.img;
  const w = f.w * scale;
  const h = f.h * scale;
  const dy = Math.round(y - f.ay * scale);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x + f.ax * scale), dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
  } else {
    ctx.drawImage(img, Math.round(x - f.ax * scale), dy, w, h);
  }
  ctx.restore();
}

/** Fahrzeug-Lackierung: die häufigste Fraktion im Trupp (bei Gleichstand die erste). */
function vehicleSkin(g) {
  const count = {};
  let best = '';
  for (const c of teamMembers(g)) {
    count[c.origin] = (count[c.origin] ?? 0) + 1;
    if (!best || count[c.origin] > count[best]) best = c.origin;
  }
  return best;
}

export default function PixelBattle({ game }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const calloutRef = useRef(null);
  const [bonusList, setBonusList] = useState([]);
  const bonusKey = useRef('');
  const [bonusInfo, setBonusInfo] = useState(null);
  const infoTimer = useRef(null);
  const showBonus = (e) => {
    setBonusInfo({ ...e, at: Date.now() });
    clearTimeout(infoTimer.current);
    infoTimer.current = setTimeout(() => setBonusInfo(null), 2600);
  };
  const gameRef = useRef(game);
  gameRef.current = game;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext('2d');
    let W = 200;
    let H = LOGICAL_H;
    let px = 2;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = wrap.getBoundingClientRect();
      const dw = Math.max(1, Math.round(rect.width * dpr));
      const dh = Math.max(1, Math.round(rect.height * dpr));
      // Hochformat: Pixelgröße auch an der Breite ausrichten, damit die Szene nicht gestaucht wirkt
      px = Math.max(1, Math.min(Math.floor(dh / LOGICAL_H), Math.floor(dw / MIN_LOGICAL_W)));
      W = Math.ceil(dw / px);
      H = Math.ceil(dh / px);
      canvas.width = W * px;
      canvas.height = H * px;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const vs = {
      t: 0,
      scroll: 0,
      members: {},
      projectiles: [],
      particles: [],
      numbers: [],
      corpses: [],
      flashes: [],
      tracers: [],
      embers: [],
      weather: [],
      puddles: [],
      enemy: { flash: 0, atkT: 0, attackT: 9, hurtT: 0 },
      veh: { atkT: 0, attackT: 9 },
      shake: 0,
      cfx: createCfx(),
      lastKills: null,
      lastBossKills: null,
      lastBoss: false,
      enemyPos: { x: 0, y: 0, w: 12, h: 12, rig: null, boss: false },
      base: { tier: 'camp', approach: 3, t: -9, raid: null, seen: undefined },
    };

    const addNumber = (x, y, text, color) => vs.numbers.push({ x, y, text, color, life: 0.9 });
    const burst = (x, y, colors, n, speed = 40) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random());
        vs.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.4 + Math.random() * 0.4, color: colors[i % colors.length], g: 120 });
      }
    };
    const hitEnemy = (x, y, dmg, color) => {
      if (vs.t - (vs.enemy.lastFlash ?? 0) > (vs.lastBoss ? 0.7 : 0.25)) {
        vs.enemy.flash = vs.lastBoss ? 0.03 : 0.05;
        vs.enemy.lastFlash = vs.t;
      }
      vs.enemy.hurtT = 0.18;
      if (dmg != null) addNumber(vs.enemyPos.x + (Math.random() * 6 - 3), vs.enemyPos.y - vs.enemyPos.h - 3, shortNum(dmg), color);
      burst(x, y, [color, '#ffffff'], 4, 35);
    };

    let last = performance.now();
    // Test-Modus: Fahrzeug-Ankunft ansehen, ohne das Gebiet zu wechseln
    const onArrival = () => {
      const vid = gameRef.current.vehicles?.active;
      if (vid && !vs.trans) vs.trans = { t: 0, snap: snapshotCanvas(canvas), vid };
    };
    window.addEventListener('nv-veh-arrival', onArrival);

    // Handy: 30 statt 60 Bilder/s (halbiert die Zeichenlast, Pixelart wirkt gleich flüssig genug)
    const minFrameMs = window.matchMedia?.('(pointer: coarse)').matches ? 30 : 0;
    const frame = (now) => {
      if (now - last < minFrameMs) return;
      let dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const rawDt = dt;
      // Hit-Stop: kurzes Einfrieren bei schweren Treffern (Wucht), Zeichnen läuft weiter
      if (vs.cfx.stop > 0) { vs.cfx.stop -= dt; dt = 0; }
      vs.t += dt;
      const g = gameRef.current;
      const b = g.battle;
      const groundY = H - 16;
      const recovering = b.recoverIn > 0;
      const traveling = !recovering && b.spawnIn > 0;
      const fighting = !recovering && !traveling && b.enemy.hp > 0;
      const boss = b.enemy.boss;

      const hd = hdArtEnabled() && hdRegion(g.location) && hdReady();
      vs.hd = hd;
      {
        const cnt = {};
        for (const c of g.team.map((id) => g.roster.find((r) => r.id === id)).filter(Boolean)) cnt[c.origin ?? 'terran'] = (cnt[c.origin ?? 'terran'] ?? 0) + 1;
        setTheme(Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'terran');
      }
      // Größe der Figuren für Klasseneffekte (neue Grafik 40, alte Pixelfiguren ca. 32)
      const csz = hd ? HD_SIZE.crew : 32;
      // Figur-Daten für die Klasseneffekte (beide Grafiken): Klasse, Fraktion, Körpermitte, Hand, Mündung
      const fxInfo = (m, state = 'idle', a = 0) => {
        if (hd) {
          const fid = figFor(m.c);
          const ctr = hdPoint(fid, 'center', m.x, m.y, csz, state, a);
          const mzp = hdPoint(fid, 'muzzle', m.x, m.y, csz, state, a);
          // Regelwerk: alles, was die Figur abfeuert oder wirft, startet an der Waffe (Mündung); Drohne und Geschütz haben eigene Anker
          return { cls: figClass(fid), origin: figOrigin(fid), ctr, hnd: mzp, mz: mzp, gun: hdPoint(fid, 'gun', m.x, m.y, csz, state, a), drone: hdPoint(fid, 'drone', m.x, m.y, csz, state, a), sh: hdShield(fid, m.x, m.y, csz, state, a) };
        }
        const k = crewFx(m.c);
        const mu = m.rig.attack?.[1]?.muzzle ?? [8, -16];
        const mzp = { x: m.x + mu[0], y: m.y + mu[1] };
        return { cls: k.cls, origin: k.origin, ctr: { x: m.x + 1, y: m.y - csz * 0.5 }, hnd: mzp, mz: mzp, gun: { x: m.x + csz * 0.5, y: m.ground - csz * 0.16 }, drone: { x: m.x - csz * 0.3, y: m.y - csz * 0.95 } };
      };
      // Neue Grafik: Zonen- und Gebietswechsel per kurzer Schwarzblende statt Laufen und Fahrzeug-Einfahrt
      const zoneKey = `${g.location.planet}/${g.location.region}/${g.location.zone}`;
      if (hd && vs.zoneKey && vs.zoneKey !== zoneKey) vs.fade = { t: 0 };
      vs.zoneKey = zoneKey;

      // Gebietswechsel mit Fahrzeug: Bild der alten Szene merken, Fahrzeug fährt in die neue
      const locKey = `${g.location.planet}/${g.location.region}`;
      if (!hd && vs.locKey && vs.locKey !== locKey && g.vehicles?.active && !vs.trans) {
        vs.trans = { t: 0, snap: snapshotCanvas(canvas), vid: g.vehicles.active };
      }
      vs.locKey = locKey;
      if (vs.trans) {
        vs.trans.t += dt;
        if (vs.trans.t > TRANS.total) vs.trans = null;
        else if (vs.trans.t < TRANS.drive) vs.scroll += 150 * dt * (1 - vs.trans.t / TRANS.drive);
      }
      const scene = sceneFor(g.location);
      const enemyRigName = enemyRigId(scene, b.enemy, hasCharacter);
      const enemyRig = getRig(enemyRigName);
      const enemyMelee = CHARACTERS[enemyRigName]?.stance === 'melee';
      const eScale = boss ? 2 : 1;
      // Neue Grafik (handgezeichnete Teile-Figuren), sobald geladen; sonst Pixel-Figuren
      // Neue Grafik: kein Zeilenraster über der gezeichneten Szene (CSS .arena-hd)
      if (hd !== vs.hdOn) { vs.hdOn = hd; wrap.closest('.arena')?.classList.toggle('arena-hd', hd); }
      const eFig = hd ? enemyFig(enemyRigName, boss) : null;
      const eSize = boss ? HD_SIZE.boss : HD_SIZE.enemy;

      // Kills erkennen -> Gegner fällt um, Funken und Münzen
      const kills = g.stats.kills;
      const bossKills = g.stats.bossKills;
      if (vs.lastKills !== null && (kills > vs.lastKills || bossKills > vs.lastBossKills)) {
        const e = vs.enemyPos;
        const wasBoss = bossKills > vs.lastBossKills;
        vs.corpses.push({ rig: e.rig, x: e.x, y: e.y, scale: e.scale, t: 0, hdFig: e.hdFig, size: e.size });
        burst(e.x, e.y - e.h / 2, ['#ffffff', '#ffd24d', '#ff8a3d', '#8d96b5'], wasBoss ? 40 : 12, wasBoss ? 70 : 40);
        if (vs.S) onKill(vs.S, e.x, e.y, wasBoss);
        for (let i = 0; i < (wasBoss ? 8 : 3); i++) vs.particles.push({ x: e.x, y: e.y - 6, vx: (Math.random() - 0.5) * 30, vy: -50 - Math.random() * 30, life: 0.8, color: '#ffcf5c', g: 160, size: 2 });
        if (wasBoss) vs.shake = 0.5;
      }
      vs.lastKills = kills;
      vs.lastBossKills = bossKills;
      if (boss && !vs.lastBoss) vs.shake = 0.4;
      vs.lastBoss = boss;

      if (traveling && !hd) vs.scroll += 40 * dt;

      // Aufstellung nach Regelwerk (formation.js, docs/kampfszene.md): Schildträger vorne, Schützen dahinter,
      // Scharfschützen hinten, Jetpacks darüber, Fahrzeug hinter der letzten Reihe (groß, ragt links aus dem Bild).
      const members = teamMembers(g);
      const armyIds = armyList(g).slice(0, 3);
      const vid = g.vehicles?.active ?? null;
      const veh = vid ? getVehicle(vid, vehicleSkin(g)) : null;
      const flyVeh = vid ? isFlyingVehicle(vid) : false;
      const hvMain = hd && vid ? hdVehicle(vid) : null;
      const vehWidth = (id, v, hv) => {
        if (hv) return hdVehicleGeom(id, hv, 0, 0, { S: csz }).w;
        const f = v?.idle?.[0];
        return f ? f.w * (v.scale ?? 1) : 0;
      };
      const groundVehW = veh && !flyVeh ? vehWidth(vid, veh, hvMain) : 0;
      const form = formation(members.map((c) => ({ cls: crewFx(c).cls })), { W, groundY, S: csz, veh: groundVehW ? { w: groundVehW } : null });
      const team = form.order.map((idx, i) => {
        const c = members[idx];
        const sl = form.slots[idx];
        const rig = rigFor(c);
        const fly = sl.fly && !recovering ? sl.fly + Math.sin(vs.t * 2.2 + i) * (hd ? 2 : 1.5) : 0;
        return { c, x: sl.x, y: (fly ? groundY : sl.y) - fly, ground: fly ? groundY : sl.y, rig, fly, rank: sl.rank };
      });
      // Fahrzeug-Platz (Regelwerk): Bodenfahrzeug hinten links am Boden, Flieger hoch über der hinteren Formation
      const vehiclePlace = (v, id) => {
        const fly = isFlyingVehicle(id);
        let x = fly ? form.flyVeh.x : form.vehX;
        if (vs.trans && vs.trans.t < TRANS.drive) { const k = vs.trans.t / TRANS.drive; x = -80 + (x + 80) * (1 - (1 - k) * (1 - k)); }
        if (fly) return { x, y: form.flyVeh.y + Math.sin(vs.t * 2) * 1.5 + (hd ? 0 : csz * 0.4), groundY, fly };
        return { x, y: groundY - 3 + (v.float ? Math.sin(vs.t * 2.6) * 0.8 - 2 : 0), groundY: groundY - 3, fly };
      };
      const front = [...team].reverse().find((m) => !m.fly) ?? team[team.length - 1];
      // Aktive Boni (alle 0,5 s neu berechnen)
      if (!vs.bonus || vs.t - vs.bonusT > 0.5) {
        vs.bonus = collectBonuses(g, members);
        vs.bonusT = vs.t;
        const key = vs.bonus.list.map((e) => e.id).join('|');
        if (key !== bonusKey.current) { bonusKey.current = key; setBonusList(vs.bonus.list); }
      }
      const bonus = vs.bonus;
      const flags = bonusFlags(bonus);
      const shieldUp = flags.has('s:guardian') || flags.has('guardian-any');

      // Gegner-Position
      const eW = hd ? eSize * 0.45 : 14 * eScale;
      const eH = hd ? eSize : 30 * eScale;
      const spot = Math.max(front ? form.enemyX + eW / 2 : 60, W - eW - 8);
      const enter = traveling && !hd ? b.spawnIn / SPAWN_DELAY : 0;
      const ex = spot + enter * (W + 20 - spot);
      const ey = groundY;
      vs.enemyPos = { x: ex, y: ey, w: eW, h: eH, rig: enemyRig, scale: eScale, hdFig: eFig, size: eSize };

      // Angriffe des Teams
      for (const m of team) {
        const ms = (vs.members[m.c.id] ??= { atkT: Math.random(), attackT: 9, hurtT: 0, flash: 0 });
        ms.attackT += dt;
        ms.hurtT = Math.max(0, ms.hurtT - dt);
        ms.flash = Math.max(0, ms.flash - dt);
        if (!fighting) continue;
        const a = ATTACK[m.c.classId] ?? ATTACK.soldier;
        ms.atkT += dt;
        if (ms.atkT < a.period) continue;
        ms.atkT = 0;
        ms.attackT = 0;
        const st = charStats(m.c);
        const dmg = st.atk * a.period;
        const fi = fxInfo(m, 'attack', 0.1);
        const hx = fi.mz.x;
        const hy = fi.mz.y;
        {
          // Klasseneffekt: geht von der Figur aus (Mündung, Hand, Körpermitte), in beiden Grafiken gleich
          const res = cfxFire(vs.cfx, {
            cls: fi.cls, origin: fi.origin, x: m.x, y: m.y, size: csz, mx: hx, my: hy, hx: fi.hnd.x, hy: fi.hnd.y, cx: fi.ctr.x, cy: fi.ctr.y, gx: fi.gun.x, gy: fi.gun.y, dx: fi.drone.x, dy: fi.drone.y, sh: vs.members[m.c.id]?.sh ?? fi.sh, fly: m.fly, back: !m.fly && m.rank !== 0,
            tx: ex - eW / 2, ty: ey - eH / 2, groundY, boss, team: team.map((o) => ({ x: o.x, y: o.y, cx: o.x, cy: o.y - csz * 0.55 })),
          });
          vs.shake = Math.max(vs.shake, res.shake);
          if (res.stop) vs.cfx.stop = Math.max(vs.cfx.stop, res.stop);
        }
        // Neue Grafik: die Klasseneffekte zeichnen den Schuss, die Geschosse hier rechnen nur den Treffer (unsichtbar)
        const q = { quiet: true };
        if (a.kind === 'shot') {
          for (const pr of decorateShot({ flags, boss }, m, { x: hx, y: hy, delay: 0.1, color: a.color, speed: a.speed, dmg, ...q })) vs.projectiles.push(pr);
        } else if (a.kind === 'beam') {
          vs.projectiles.push({ x: hx, y: hy, delay: 0.1, color: a.color, beam: 0.18, dmg, hit: false, ...q });
        } else if (a.kind === 'melee') {
          vs.projectiles.push({ melee: true, delay: 0.12, dmg, x: ex - eW / 2, y: ey - eH / 2 });
        } else if (a.kind === 'heal') {
          vs.projectiles.push({ x: hx, y: hy, delay: 0.1, color: '#ffe066', speed: 180, dmg, ...q });
          for (const o of team) vs.particles.push({ x: o.x, y: o.y - 28, vx: (Math.random() - 0.5) * 8, vy: -16, life: 0.7, color: '#5dff8f', g: 0, plus: true });
          if (st.heal > 0) addNumber(m.x, m.y - 34, `+${shortNum(st.heal * a.period)}`, '#5dff8f');
        }
      }

      // Fahrzeug: Position und Aktionen (rein optisch, die Werte rechnet die Spiellogik)
      let vPos = null;
      if (veh) {
        const vv = vs.veh;
        vv.attackT += dt;
        vPos = vehiclePlace(veh, vid);
        if (fighting) {
          vv.atkT += dt;
          const period = vid === 'prism' ? 0 : VEH_PERIOD[vid] ?? 1.6; // Prisma-Panzer: Dauerstrahl statt Schüssen
          if (period && vv.atkT >= period) {
            vv.atkT = 0;
            vv.attackT = 0;
            if (vid === 'medevac') {
              cfxVehicle(vs.cfx, { id: vid, x: vPos.x, team: team.map((o) => ({ x: o.x, y: o.y })), size: csz });
              for (const o of team) vs.particles.push({ x: o.x, y: o.y - 30, vx: 0, vy: -14, life: 0.8, color: '#5dff8f', g: 0, plus: true });
            } else {
              const mz0 = veh.muzzle ?? [14, -30];
              let mz = [mz0[0] * veh.scale, mz0[1] * veh.scale];
              const hv = hd ? hdVehicle(vid) : null;
              if (hv) { const gm = hdVehicleGeom(vid, hv, vPos.x, vPos.y, { hover: vPos.fly, S: csz }); mz = [gm.mx - vPos.x, gm.my - vPos.y]; }
              const vr = cfxVehicle(vs.cfx, { id: vid, x: vPos.x, y: vPos.y, mx: vPos.x + mz[0], my: vPos.y + mz[1], tx: ex - eW / 2, ty: ey - eH / 2, groundY, boss, size: csz, team: team.map((o) => ({ x: o.x, y: o.y })) });
              vs.shake = Math.max(vs.shake, vr.shake);
              vs.projectiles.push({ quiet: true, x: vPos.x + mz[0], y: vPos.y + mz[1], delay: 0, color: vid === 'gunship' ? '#ff5c3d' : vid === 'dropship' ? '#ff9a3d' : vid === 'carrier' ? '#3dd6e8' : vid === 'bike' ? '#3dffb0' : vid === 'artillery' ? '#ffcf3d' : vid === 'miner' ? '#ff7a1a' : '#ffd24d', speed: vid === 'miner' ? 220 : 300, big: vid === 'stomper' || vid === 'miner' || vid === 'artillery', dmg: null, vy: (vid === 'gunship' || vid === 'dropship' || vid === 'carrier') ? (ey - 14 - (vPos.y + mz[1])) / Math.max(20, ex - vPos.x) * 300 : 0 });
            }
          }
        }
      }

      // Während der Fahrzeug-Ankunft sitzt das Team im Fahrzeug und steigt dann aus
      if (vs.trans && vPos) {
        team.forEach((m, i) => memberTransition(m, i, vs.trans, vPos));
        if (!veh.hover && vs.trans.t < TRANS.drive + 0.4 && Math.random() < dt * 30) dustPuff(vs, vPos.x - 24, groundY);
      } else if (vPos && traveling && veh && !veh.hover && Math.random() < dt * 14) dustPuff(vs, vPos.x - 24, groundY);

      // Angriffe des Gegners
      const en = vs.enemy;
      en.flash = Math.max(0, en.flash - dt);
      en.hurtT = Math.max(0, en.hurtT - dt);
      en.attackT += dt;
      const enemyColor = scene.biome.fx.tracers[1];
      // Treffer auf eine Figur des Teams: Aufblitzen, Zahl und Funken
      const hitMember = (m, dmg, color = '#ff5c7a') => {
        const ms = vs.members[m.c.id];
        if (ms) { ms.flash = 0.08; ms.hurtT = 0.2; }
        if (dmg != null && dmg > 0) addNumber(m.x, m.y - 36, `-${shortNum(dmg)}`, color);
        burst(m.x + 4, m.y - 14, [color, '#ffffff'], 5, 28);
      };
      // Mündung des Gegners (Pixel-Figuren sind gespiegelt, die neuen Figuren schauen schon nach links)
      const enemyMuzzle = (lx) => {
        if (hd) { const p = hdPoint(eFig, 'muzzle', 0, 0, eSize, 'attack', 0.1); return { x: lx + p.x, y: ey + p.y }; }
        const mz = enemyRig.attack[1].muzzle ?? [8, -16];
        return { x: lx - mz[0] * eScale, y: ey + mz[1] * eScale };
      };
      const muzzleAt = () => enemyMuzzle(ex - en.lunge);
      const say = (text, cls = '') => {
        const el = calloutRef.current;
        if (!el) return;
        el.textContent = text;
        el.className = 'boss-callout';
        void el.offsetWidth;
        el.className = `boss-callout show ${cls}`;
      };
      const groundTeam = team.filter((m) => !m.fly);
      en.lunge = 0;
      en.aim = null;
      const cast = b.enemy.cast;
      if (fighting && front && cast) {
        const info = attackInfo(cast.id);
        const kind = info.kind;
        // Neuer Angriff? (t springt zurück oder andere ID)
        if (!en.cast || cast.t < en.cast.t - 0.01 || cast.id !== en.cast.id) {
          en.cast = { id: cast.id, released: 0 };
        }
        en.cast.t = cast.t;
        const left = cast.wind - cast.t;
        const k = Math.min(1, cast.t / cast.wind);
        en.aim = { kind, k, color: info.color, tx: kind === 'blast' || kind === 'toxic' ? (groundTeam[Math.floor(groundTeam.length / 2)] ?? front).x : front.x };
        const lead = LEAD[kind] ?? 0;
        // Geschosse so starten, dass sie beim Treffer ankommen
        if (kind === 'volley') {
          const n = Math.min(8, info.hits);
          const due = left <= lead ? Math.min(n, 1 + Math.floor((lead - left) / (lead / n))) : 0;
          while (en.cast.released < due) {
            en.cast.released++;
            en.attackT = 0;
            const mz = muzzleAt();
            const tgt = team[Math.max(0, team.length - 1 - ((en.cast.released - 1) % Math.min(2, team.length)))];
            const fl = Math.max(0.08, left);
            vs.projectiles.push({ enemyShot: true, x: mz.x, y: mz.y + ((en.cast.released % 3) - 1), tx: tgt.x + 4, ty: tgt.y - 14, speed: -(mz.x - tgt.x) / fl, color: info.color, big: boss });
            burst(mz.x, mz.y, [info.color, '#ffffff'], 2, 20);
          }
        } else if ((kind === 'toxic' || kind === 'blast') && left <= lead && !en.cast.released) {
          en.cast.released = 1;
          en.attackT = 0;
          const mz = muzzleAt();
          const fl = Math.max(0.15, left);
          if (kind === 'blast' && enemyMelee) {
            // Nahkämpfer: Schockwelle über den Boden
            vs.projectiles.push({ shockwave: true, x: ex - eW / 2, tx: (team[0]?.x ?? 0) - 8, speed: -((ex - eW / 2) - ((team[0]?.x ?? 0) - 8)) / fl, color: info.color });
          } else {
            vs.projectiles.push({ enemyShell: true, toxic: kind === 'toxic', x: mz.x, y: mz.y, vx: (en.aim.tx - mz.x) / fl, vy: (groundY - mz.y) / fl - 0.5 * 220 * fl, tx: en.aim.tx, color: info.color, life: fl });
          }
          burst(mz.x, mz.y, ['#ffffff', info.color], 5, 30);
        }
        // Ansturm im Nahkampf
        if (kind === 'melee') {
          const reach = Math.max(0, ex - eW / 2 - (front.x + 8));
          if (left > lead) en.lunge = k > 0.6 ? -((k - 0.6) / 0.4) * 2 : 0;
          else en.lunge = reach * (1 - left / lead);
        }
        if (en.recoil > 0) en.lunge = Math.max(en.lunge, en.recoilReach * (en.recoil / 0.25));
      } else {
        en.cast = null;
      }
      en.recoil = Math.max(0, (en.recoil ?? 0) - dt);

      // Treffer aus der Spiellogik
      const seq = b.enemy.hitSeq ?? 0;
      if (vs.lastHitSeq == null || !fighting) vs.lastHitSeq = seq;
      if (seq > vs.lastHitSeq && front) {
        vs.lastHitSeq = seq;
        const h = b.enemy.lastHit ?? {};
        const info = attackInfo(h.id);
        en.attackT = 0;
        en.lastKind = h.kind;
        if (h.interrupted) {
          say('Unterbrochen!', 'good');
          // Neue Grafik: der Fallensteller wirft seine Falle, sie schnappt am Gegner zu
          const tr = hd && team.find((m) => figClass(figFor(m.c)) === 'trapper');
          if (tr) {
            const hp = hdPoint(figFor(tr.c), 'hand', tr.x, tr.y, HD_SIZE.crew);
            vs.trapFx = { t: 0, x0: hp.x, y0: hp.y, x1: ex - eW * 0.2, id: tr.c.id };
            const tms = vs.members[tr.c.id];
            if (tms) tms.throwT = 0;
          }
          burst(ex, ey - eH * 0.7, ['#ffffff', '#ffd24d', '#3ee0ff'], 18, 50);
          vs.shake = Math.max(vs.shake, 0.2);
        } else if (h.kind === 'plating') {
          burst(ex, ey - eH / 2, [info.color, '#ffffff'], 16, 40);
        } else {
          const targets = h.kind === 'melee' || h.kind === 'volley' ? [front]
            : h.kind === 'blast' ? groundTeam
            : h.kind === 'toxic' ? team.filter((m) => Math.abs(m.x - (en.aim?.tx ?? front.x)) < 30)
            : team;
          const list = targets.length ? targets : [front];
          const each = (h.dmg ?? 0) / list.length;
          for (const m of list) hitMember(m, each, h.kind === 'toxic' ? '#9dff3d' : '#ff5c7a');
          if (h.kind === 'blast' && h.evaded) for (const m of team.filter((m) => m.fly)) vs.particles.push({ x: m.x, y: m.y - 30, vx: 0, vy: -20, life: 0.6, color: '#bfe3ff', g: 0, size: 2 });
          if (h.kind === 'melee') {
            en.recoil = 0.25;
            en.recoilReach = Math.max(0, ex - eW / 2 - (front.x + 8));
            for (let i = 0; i < 6; i++) vs.particles.push({ x: front.x + 6, y: front.y - 22 + i * 3, vx: -40 - i * 6, vy: -10 + i * 6, life: 0.2, color: info.color, g: 0 });
          }
          if (h.kind === 'charge') {
            const mz = muzzleAt();
            vs.projectiles.push({ enemyBeam: 0.45, x: mz.x, y: mz.y, color: info.color });
            vs.shake = Math.max(vs.shake, 0.45);
          }
          if (boss && (h.kind === 'melee' || h.kind === 'blast')) vs.shake = Math.max(vs.shake, 0.2);
          if (shieldUp && h.kind !== 'blast') { vs.domeFlash = 0.35; cfxDomeHit(vs.cfx, team.map((m) => ({ x: m.x, y: m.y, ground: m.ground, fly: m.fly, cls: fxInfo(m).cls, size: csz }))); }
          if (h.blocked > 0) cfxBlock(vs.cfx);
          if (h.blocked > 0) {
            vs.shield = { m: front.c.id, life: 0.5 };
            if (h.blocked >= 0.3 && (boss || h.blocked >= 0.6) && vs.t - (vs.lastSay ?? -9) > 5) { vs.lastSay = vs.t; say(h.blocked >= 0.6 ? 'Geblockt!' : 'Abgeschwächt', 'good'); }
          }
          if (h.evaded && boss) say('Ausgewichen!', 'good');
        }
      }
      // Gift wirkt nach
      if ((b.dot?.left ?? 0) > 0 && Math.random() < dt * 8) {
        const m = team[Math.floor(Math.random() * team.length)];
        if (m) vs.particles.push({ x: m.x - 3 + Math.random() * 8, y: m.y - 20 - Math.random() * 10, vx: 0, vy: 10, life: 0.6, color: Math.random() < 0.5 ? '#9dff3d' : '#5ac828', g: 60 });
      }
      if (vs.shield) vs.shield.life -= dt;

      // Projektile
      const hitX = ex - eW / 2;
      vs.projectiles = vs.projectiles.filter((p) => {
        if (p.delay > 0) { p.delay -= dt; return true; }
        if (p.enemyShot) {
          p.x += p.speed * dt;
          p.y += ((p.ty ?? p.y) - p.y) * Math.min(1, dt * 8);
          if (p.x <= p.tx) { burst(p.tx, p.ty ?? p.y, [p.color, '#ffffff'], 3, 25); return false; }
          return true;
        }
        if (p.enemyShell) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 220 * dt;
          if ((p.life -= dt) <= 0 || p.y >= groundY) {
            // Einschlag (Schaden kommt aus der Spiellogik)
            if (p.toxic) {
              burst(p.tx, groundY - 3, [p.color, '#5ac828', '#eaffb0'], boss ? 24 : 12, 40);
              vs.puddles.push({ x: p.tx, life: 3 });
            } else {
              vs.flashes.push({ x: p.tx, y: groundY - 4, life: 0.6, r: boss ? 10 : 7 });
              burst(p.tx, groundY - 4, ['#ffffff', p.color, '#ffcf5c', '#3a3030'], boss ? 26 : 14, 60);
              vs.shake = Math.max(vs.shake, boss ? 0.3 : 0.12);
            }
            return false;
          }
          return true;
        }
        if (p.enemyBeam !== undefined) { p.enemyBeam -= dt; return p.enemyBeam > 0; }
        if (p.airBomb) return stepAirBomb(p, dt, groundY, vs);
        if (p.shockwave) {
          p.x += p.speed * dt;
          if (Math.random() < 0.6) vs.particles.push({ x: p.x, y: groundY - 1, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0.35, color: Math.random() < 0.5 ? p.color : '#5a4a3a', g: 200 });
          return p.x > p.tx;
        }
        if (p.melee) {
          if (fighting) hitEnemy(hitX, ey - eH / 2, p.dmg, '#bfe3ff');
          return false;
        }
        if (p.beam !== undefined) {
          if (!p.hit) { p.hit = true; if (fighting) hitEnemy(hitX, p.y, p.dmg, '#3ee0ff'); }
          p.beam -= dt;
          p.tx = hitX;
          return p.beam > 0;
        }
        p.x += p.speed * dt;
        if (p.vy) p.y += p.vy * dt;
        if (p.x >= hitX) {
          if (fighting) hitEnemy(hitX, p.y, p.dmg, '#ffe066');
          return false;
        }
        return true;
      });

      cfxStep(vs.cfx, rawDt, { shake: (v) => { vs.shake = Math.max(vs.shake, v); }, stop: (v) => { vs.cfx.stop = Math.max(vs.cfx.stop, v); } });

      vs.particles = vs.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.g ?? 0) * dt;
        return p.life > 0;
      });
      vs.numbers = vs.numbers.filter((n) => {
        n.life -= dt;
        n.y -= 14 * dt;
        return n.life > 0;
      });
      if (vs.numbers.length > 14) vs.numbers.splice(0, vs.numbers.length - 14);
      vs.corpses = vs.corpses.filter((c) => {
        if (traveling) c.x -= 40 * dt;
        return (c.t += dt) < 1.1;
      });
      vs.shake = Math.max(0, vs.shake - dt);

      // ---------- Zeichnen ----------
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const sx = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
      const sy = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 2) : 0;
      ctx.translate(sx, sy);
      if (!(hd && drawHdBg(ctx, W + 2, H + 2, groundY, vs.scroll))) drawBiome(ctx, W + 2, H + 2, groundY, vs.scroll, vs.t, scene);

      // Ferne Gefechte: Explosionen, Leuchtspuren und Glut
      const fx = scene.biome.fx;
      const bat = scene.battle;
      if (Math.random() < dt * 1.4 * bat) vs.flashes.push({ x: Math.random() * W, y: groundY - 6 - Math.random() * 16, life: 0.6, r: 3 + Math.random() * 4 });
      if (Math.random() < dt * 2.8 * bat) {
        const fromLeft = Math.random() < 0.5;
        vs.tracers.push({ x: fromLeft ? -6 : W + 6, y: 8 + Math.random() * (groundY - 34), vx: (fromLeft ? 1 : -1) * (150 + Math.random() * 90), vy: -8 + Math.random() * 16, color: fx.tracers[fromLeft ? 0 : 1] });
      }
      if (Math.random() < dt * 8 * bat) vs.embers.push({ x: Math.random() * W, y: groundY - Math.random() * 4, vx: 3 + Math.random() * 6, vy: -8 - Math.random() * 10, life: 2 + Math.random() * 2 });
      vs.flashes = vs.flashes.filter((f) => (f.life -= dt) > 0);
      vs.tracers = vs.tracers.filter((tr) => {
        tr.x += tr.vx * dt;
        tr.y += tr.vy * dt;
        return tr.x > -10 && tr.x < W + 10;
      });
      vs.embers = vs.embers.filter((e) => {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        return (e.life -= dt) > 0;
      });
      for (const f of vs.flashes) {
        const a = f.life / 0.6;
        const rr = f.r * (1.4 - a * 0.4);
        ctx.fillStyle = `rgba(${fx.flash[0]},${Math.round(fx.flash[1] * (0.6 + a * 0.4))},${fx.flash[2]},${a * 0.85})`;
        for (let dy = -rr; dy <= rr; dy++) {
          const half = Math.floor(Math.sqrt(rr * rr - dy * dy));
          ctx.fillRect(Math.round(f.x - half), Math.round(f.y + dy), half * 2, 1);
        }
      }
      for (const tr of vs.tracers) {
        ctx.fillStyle = tr.color;
        ctx.fillRect(Math.round(tr.x) - (tr.vx > 0 ? 4 : 0), Math.round(tr.y), 5, 1);
      }
      for (const e of vs.embers) {
        ctx.fillStyle = fx.embers[Math.sin(vs.t * 12 + e.x) > 0 ? 0 : 1];
        ctx.globalAlpha = Math.min(1, e.life);
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
      }
      ctx.globalAlpha = 1;
      spawnWeather(vs.weather, scene, W, groundY, dt);
      vs.weather = stepWeather(ctx, vs.weather, dt, vs.t);
      if (boss) {
        ctx.fillStyle = `rgba(255,40,80,${0.08 + Math.sin(vs.t * 3) * 0.04})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Planetenbasis: feste Gebäude hinter dem Trupp, Überfälle laufen als Animation darüber
      {
        const vb = vs.base;
        if (vs.t - vb.t > 0.5) {
          const bt = baseTier(g);
          vb.tier = bt.id;
          vb.approach = bt.approach;
          vb.t = vs.t;
        }
        const lr = g.base?.lastRaid ?? null;
        const key = lr ? `${lr.won}|${lr.loot}|${lr.lost}|${lr.faction}|${lr.defenders}|${lr.chance}|${lr.n ?? ''}` : '';
        if (vb.seen === undefined) vb.seen = key;
        else if (key !== vb.seen) {
          vb.seen = key;
          if (lr && !vb.raid && !document.hidden) vb.raid = startRaid(lr, baseDefenders(g), vb.approach, Math.floor(vs.t * 10));
        }
        // Neue Grafik: die Pixel-Basis passt nicht in die gezeichnete Szene, sie erscheint nur während eines Überfalls
        // (Basis-Gebäude im neuen Stil folgen in einer späteren Etappe)
        const bd = hd && !vb.raid ? null : drawBase(ctx, vb.tier, groundY, { shake: vb.raid?.hit > 0.2, glowRed: vb.raid?.hit ?? 0 });
        if (bd && vb.raid && !drawRaid(ctx, vb.raid, dt, { W, groundY, posts: bd.posts, right: bd.right, burst, say })) vb.raid = null;
      }

      // Gefallene Gegner (ziehen beim Weiterlaufen mit dem Boden mit)
      for (const c of vs.corpses) {
        if (c.hdFig && hd) {
          hdShadow(ctx, c.x, c.y, c.size * 0.4);
          drawHdFigure(ctx, c.hdFig, { x: c.x, y: c.y, size: c.size, state: 'death', a: c.t, t: vs.t, alpha: Math.min(1, (1.1 - c.t) * 3) });
          continue;
        }
        const f = frameAt(c.rig, 'death', c.t, 8, false);
        shadow(ctx, c.x, c.y, 10 * c.scale);
        drawFrame(ctx, f, c.x, c.y, { flip: true, scale: c.scale, alpha: Math.min(1, (1.1 - c.t) * 3) });
      }

      // Fahrzeug-Armee: Begleiter stehen weiter hinten (höher im Bild, kleiner, leicht im Dunst) hinter der Truppe
      if (armyIds.length) {
        const moving = traveling || (vs.trans && vs.trans.t < TRANS.drive);
        const baseX = form.vehX ?? W * 0.2;
        armyIds.forEach((aid, i) => {
          const av = getVehicle(aid, vehicleSkin(g));
          if (!av) return;
          const k = 0.72 - i * 0.06;
          const dx = baseX + W * 0.17 * (i + 1);
          const y = groundY - 9 - 6 * i;
          const hva = hd ? hdVehicle(aid) : null;
          // Begleiter greifen ebenfalls an (langsamerer Takt als das aktive Fahrzeug, versetzt), Effekte aus ihrer Mündung
          vs.army ??= {};
          const ast = (vs.army[aid] ??= { t: 0.5 + i * 0.7, kick: 9 });
          ast.kick += dt;
          if (fighting && !recovering && !traveling) {
            ast.t -= dt;
            if (ast.t <= 0) {
              ast.t = (VEH_PERIOD[aid] ?? 1.6) * 1.8;
              ast.kick = 0;
              let mx = dx + 10, my = y - 12;
              if (hva) { const gm = hdVehicleGeom(aid, hva, dx, y, { k, S: csz }); mx = gm.mx; my = gm.my; }
              else if (av.muzzle) { mx = dx + av.muzzle[0] * av.scale * k; my = y + av.muzzle[1] * av.scale * k; }
              cfxVehicle(vs.cfx, { id: aid, x: dx, y, mx, my, tx: ex - eW / 2, ty: ey - eH / 2, groundY, boss, size: csz, team: team.map((o) => ({ x: o.x, y: o.y })), escort: true });
            }
          }
          if (hva) { drawHdVehicle(ctx, aid, hva, dx, y, { alpha: 0.82, k, S: csz, shadow: true, kick: Math.exp(-ast.kick * 12) }); return; }
          const f = vehicleFrame(av, { moving, attackT: fighting ? Math.min(9, ast.kick) : 9, t: vs.t + i * 0.7 });
          shadow(ctx, dx, y, Math.round(f.w * av.scale * k * 0.6));
          drawFrame(ctx, f, dx, y, { scale: av.scale * k, alpha: 0.82 });
        });
      }

      // Fahrzeug (große Maschine im Hintergrund, hinter dem Team)
      if (veh && vPos) {
        const moving = traveling || (vs.trans && vs.trans.t < TRANS.drive);
        const f = vehicleFrame(veh, { moving, attackT: vs.veh.attackT, t: vs.t });
        const hvm = hd ? hdVehicle(vid) : null;
        if (hvm) drawHdVehicle(ctx, vid, hvm, vPos.x, vPos.y, { S: csz, groundY, hover: vPos.fly, kick: Math.exp(-vs.veh.attackT * 12), tilt: (veh.hover ? Math.sin(vs.t * 2) * 1.2 : 0) + (moving ? 1.5 : 0) });
        else {
          shadow(ctx, vPos.x, vPos.groundY, veh.hover ? 30 : Math.round(f.w * veh.scale * 0.6));
          drawFrame(ctx, f, vPos.x, vPos.y, { scale: veh.scale });
        }
        // Prisma-Panzer: Dauerstrahl, der sich mit der Zeit auf demselben Gegner bündelt
        if (vid === 'prism' && fighting && !recovering && !traveling && (veh.muzzle || hvm)) {
          const k = Math.min(1, (b.enemy?.age ?? 0) / 10);
          const gm = hvm ? hdVehicleGeom(vid, hvm, vPos.x, vPos.y, { hover: vPos.fly, S: csz }) : null;
          const mx = gm ? gm.mx : vPos.x + veh.muzzle[0];
          const my = gm ? gm.my : vPos.y + veh.muzzle[1];
          const tx = ex - (en.lunge ?? 0);
          const ty = ey - eH * 0.5;
          const col = k > 0.6 ? '#ffffff' : '#ff4fd8';
          glowLine(ctx, [[mx, my], [(mx + tx) / 2, my + (ty - my) / 2 + Math.sin(vs.t * 40) * 0.6], [tx, ty]], col, 0.5 + k * 0.45, 0.9 + k * 2.2, null);
          glow(ctx, tx, ty, 3 + k * 6, '#ff4fd8', 0.35 + k * 0.4);
        }
      }

      // Bonus-Effekte: Szene-Zustand für alle Ebenen
      const S = { hd, S: csz, vs, t: vs.t, dt, team, front, groundY, W, H, ex: ex - (en.lunge ?? 0), ey, eW, eH, boss, fighting, recovering, flags, battle: b };
      vs.S = S;
      fxBack(ctx, S);

      const ambOf = () => team.map((m) => {
        const fi = fxInfo(m);
        return { x: m.x, y: m.y, ground: m.ground, fly: m.fly, cls: fi.cls, cx: fi.ctr.x, cy: fi.ctr.y, hx: fi.hnd.x, hy: fi.hnd.y, mx: fi.mz.x, my: fi.mz.y, sh: vs.members[m.c.id]?.sh ?? fi.sh, size: csz };
      });
      // Schutzkuppel (Regelwerk): Viertelkreis vom linken Rand bis vor die Front; so hoch, dass jede Figur, jeder Flieger
      // und das Fahrzeug mit Abstand darunter liegen (Ellipse wird zum Rand hin niedriger, daher je Punkt prüfen)
      {
        const rx = form.domeX1;
        const pts = team.map((m) => [m.x + csz * 0.3, m.y - csz * 1.05]);
        if (vPos && veh) {
          const hv = hd ? hdVehicle(vid) : null;
          const gm = hv ? hdVehicleGeom(vid, hv, vPos.x, vPos.y, { hover: vPos.fly, S: csz }) : null;
          const w = gm ? gm.w : (veh.idle?.[0]?.w ?? 40) * (veh.scale ?? 1);
          const top = gm ? gm.bottom - gm.h : vPos.y - (veh.idle?.[0]?.h ?? 30) * (veh.scale ?? 1);
          pts.push([vPos.x + w * 0.4, top], [vPos.x, top]);
        }
        let need = 0;
        for (const [x, y] of pts) need = Math.max(need, (groundY - y) / Math.sqrt(1 - Math.min(0.92, Math.max(0, x) / rx) ** 2));
        vs.cfx.dome = { x1: rx, top: Math.max(4, groundY - need - csz * 0.2), gy: groundY };
      }
      if (!recovering) cfxBack(ctx, vs.cfx, ambOf(), vs.t, dt);
      cfxDraw(ctx, vs.cfx, groundY, 'back'); // Schüsse hinterer Reihen laufen hinter den Kameraden vorne

      // Team
      team.forEach((m, i) => {
        const ms = vs.members[m.c.id] ?? { attackT: 9, hurtT: 0, flash: 0 };
        let f;
        if (m.hidden) return;
        if (hd) {
          let state = 'idle', a = 0;
          if (recovering) { state = 'death'; a = 5 - b.recoverIn; }
          else if (ms.hurtT > 0) { state = 'hurt'; a = 0.2 - ms.hurtT; }
          else if (ms.throwT != null && ms.throwT < 0.45) { state = 'throw'; a = ms.throwT; }
          else if (ms.attackT < 0.4) { state = 'attack'; a = ms.attackT; }
          if (ms.throwT != null) ms.throwT += dt;
          hdShadow(ctx, m.x + 1, m.ground, m.fly ? 12 : 18, 1, m.fly);
          const drawn = drawHdFigure(ctx, figFor(m.c), { x: m.x, y: m.y, size: HD_SIZE.crew, state, a, t: vs.t, ph: i * 1.7, white: ms.flash > 0, ready: fighting });
          if (vs.members[m.c.id]) vs.members[m.c.id].sh = drawn?.sh ?? null;
          return;
        }
        if (recovering) f = frameAt(m.rig, 'death', 5 - b.recoverIn, 8, false);
        else if (traveling || m.walking) f = frameAt(m.rig, 'walk', vs.t + m.x * 0.01, 12);
        else if (ms.hurtT > 0) f = frameAt(m.rig, 'hurt', 0.2 - ms.hurtT, 10, false);
        else if (ms.attackT < 0.4) f = frameAt(m.rig, 'attack', ms.attackT, 10, false);
        else f = frameAt(m.rig, 'idle', vs.t + m.x * 0.05, 4);
        shadow(ctx, m.x + 1, m.ground, m.fly ? 8 : 12);
        drawFrame(ctx, f, m.x, m.y, { white: ms.flash > 0 });
      });

      fxFront(ctx, S);

      // Gegner
      if (!(traveling && enter > 0.97)) {
        let f;
        if (traveling) f = frameAt(enemyRig, 'walk', vs.t, 12);
        else if (en.hurtT > 0 && !boss) f = frameAt(enemyRig, 'hurt', 0.18 - en.hurtT, 10, false);
        else if ((b.enemy.stagger ?? 0) > 0) f = frameAt(enemyRig, 'hurt', 0.05 + (Math.sin(vs.t * 8) > 0 ? 0.1 : 0), 10, false);
        else if (en.attackT < 0.4) f = frameAt(enemyRig, en.lastKind === 'charge' || (boss && en.lastKind === 'blast') ? 'special' : 'attack', en.attackT, 10, false);
        else if (en.aim && (en.aim.kind === 'charge' || en.aim.kind === 'plating' || en.aim.k > 0.7)) f = frameAt(enemyRig, 'charge', vs.t, en.aim.kind === 'charge' ? 6 + en.aim.k * 14 : 12);
        else f = frameAt(enemyRig, 'idle', vs.t, 4);
        const lx = ex - en.lunge;
        if (hd) hdShadow(ctx, lx, ey, eSize * 0.5, traveling ? Math.max(0, 1 - b.spawnIn / SPAWN_DELAY) : 1);
        else shadow(ctx, lx, ey, (boss ? 14 : 10) * eScale);
        // Vorwarnung: Aufladen an der Waffe, Zielmarkierung, Warnsymbol bei Ladeangriffen
        if (en.aim && en.aim.k > 0.5 && en.aim.kind !== 'melee' && en.aim.kind !== 'plating') {
          const k = (en.aim.k - 0.5) / 0.5;
          const blink = Math.sin(vs.t * (en.aim.kind === 'charge' ? 10 + k * 30 : 30)) > 0;
          const { x: mx, y: my } = enemyMuzzle(lx);
          ctx.fillStyle = en.aim.color;
          ctx.globalAlpha = 0.5 + k * 0.5;
          const rr = Math.round(1 + k * (en.aim.kind === 'charge' ? 6 : boss ? 3 : 2));
          ctx.fillRect(Math.round(mx) - rr, Math.round(my) - rr, rr * 2, rr * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
          ctx.globalAlpha = 1;
          if (en.aim.kind === 'blast' || en.aim.kind === 'toxic') {
            ctx.fillStyle = blink ? '#ff3d3d' : '#ffcf3d';
            const tx = Math.round(en.aim.tx);
            const r = Math.round(6 + (1 - k) * 10);
            ctx.fillRect(tx - r, groundY + 1, 3, 1); ctx.fillRect(tx + r - 2, groundY + 1, 3, 1);
            ctx.fillRect(tx - 1, groundY + 1, 2, 1);
          }
          if (en.aim.kind === 'charge') {
            ctx.globalAlpha = 0.2 + k * 0.4;
            ctx.fillStyle = en.aim.color;
            ctx.fillRect(0, Math.round(my), Math.round(mx), 1);
            ctx.globalAlpha = 1;
          }
        }
        if (en.aim && en.aim.kind === 'charge') {
          // Warnsymbol über dem Kopf, blinkt schneller, je näher der Treffer
          const k = en.aim.k;
          if (Math.sin(vs.t * (6 + k * 26)) > -0.2) {
            const hx = Math.round(lx), hy = Math.round(ey - eH - 10);
            ctx.fillStyle = '#ffcf3d';
            for (let r = 0; r < 6; r++) ctx.fillRect(hx - r, hy + r, r * 2 + 1, 1);
            ctx.fillStyle = '#1a1010';
            ctx.fillRect(hx, hy + 2, 1, 2);
            ctx.fillRect(hx, hy + 5, 1, 1);
          }
          // Funken, die zur Waffe gezogen werden
          if (Math.random() < 0.5) {
            const mp = enemyMuzzle(lx);
            const a = Math.random() * Math.PI * 2;
            vs.particles.push({ x: mp.x + Math.cos(a) * 14, y: mp.y + Math.sin(a) * 14, vx: -Math.cos(a) * 40, vy: -Math.sin(a) * 40, life: 0.3, color: en.aim.color, g: 0 });
          }
        }
        if (hd) {
          let state = 'idle', a = 0;
          if (en.hurtT > 0 && !boss) { state = 'hurt'; a = 0.18 - en.hurtT; }
          else if ((b.enemy.stagger ?? 0) > 0) { state = 'hurt'; a = 0.05 + (Math.sin(vs.t * 8) > 0 ? 0.1 : 0); }
          else if (en.attackT < 0.4) { state = 'attack'; a = en.attackT; }
          drawHdFigure(ctx, eFig, { x: lx, y: ey, size: eSize, state, a, t: vs.t, ph: 2.3, white: en.flash > 0, ready: fighting, alpha: traveling ? Math.max(0, 1 - b.spawnIn / SPAWN_DELAY) ** 2 : 1 });
        } else drawFrame(ctx, f, lx, ey, { flip: true, scale: eScale, white: en.flash > 0 });
        if ((b.enemy.plating ?? 0) > 0) {
          // Panzer-Schimmer
          if (hd) drawHdFigure(ctx, eFig, { x: lx, y: ey, size: eSize, t: vs.t, ph: 2.3, white: true, alpha: 0.25 + Math.sin(vs.t * 6) * 0.12 });
          else drawFrame(ctx, f, lx, ey, { flip: true, scale: eScale, white: true, alpha: 0.25 + Math.sin(vs.t * 6) * 0.12 });
          if (Math.random() < 0.3) vs.particles.push({ x: lx - eW / 2 + Math.random() * eW, y: ey - Math.random() * eH, vx: 0, vy: -6, life: 0.4, color: '#e6f4ff', g: 0 });
        }
        fxEnemy(ctx, S);
        if ((b.enemy.stagger ?? 0) > 0) {
          for (let i = 0; i < 3; i++) {
            const a = vs.t * 5 + (i * Math.PI * 2) / 3;
            ctx.fillStyle = i % 2 ? '#ffd24d' : '#ffffff';
            ctx.fillRect(Math.round(lx + Math.cos(a) * 6 * eScale * 0.7), Math.round(ey - eH - 3 + Math.sin(a) * 2), 1, 1);
          }
        }
      }

      // Klasseneffekte (neue Grafik): Dauereffekte nur im Kampf, Einzeleffekte immer fertig laufen lassen
      {
        if (!recovering) cfxAmbient(ctx, vs.cfx, ambOf(), fighting ? { x: ex - eW / 2, y: ey - eH / 2 } : null, vs.t, groundY);
        cfxDraw(ctx, vs.cfx, groundY);
      }

      // Geworfene Falle (neue Grafik): fliegt im Bogen, schnappt vor dem Gegner zu, bleibt kurz liegen
      if (vs.trapFx) {
        const f = vs.trapFx;
        f.t += dt;
        const FLY = 0.35, w = HD_SIZE.crew * 0.5;
        if (!hd || f.t > 1.6) vs.trapFx = null;
        else if (f.t < FLY) {
          const k = f.t / FLY;
          const x = f.x0 + (f.x1 - f.x0) * k;
          const y = f.y0 + (groundY - f.y0) * k - Math.sin(k * Math.PI) * 18;
          drawTrap(ctx, 'offen', x, y + w * 0.3, w * 0.8);
        } else {
          if (!f.snapped) { f.snapped = true; burst(f.x1, groundY - 3, ['#ffd24d', '#ffffff', '#c8c8c8'], 12, 45); vs.shake = Math.max(vs.shake, 0.15); }
          ctx.save();
          ctx.globalAlpha = Math.min(1, (1.6 - f.t) * 3);
          drawTrap(ctx, 'geschnappt', f.x1, groundY + 1, w);
          ctx.restore();
        }
      }


      // Säurepfützen und Schildblase
      vs.puddles = vs.puddles.filter((pd) => (pd.life -= dt) > 0);
      for (const pd of vs.puddles) {
        ctx.globalAlpha = Math.min(1, pd.life);
        ctx.fillStyle = '#5ac828';
        ctx.fillRect(Math.round(pd.x) - 7, groundY + 1, 14, 1);
        ctx.fillStyle = '#9dff3d';
        ctx.fillRect(Math.round(pd.x) - 5, groundY + 1, 10, 1);
        if (Math.sin(vs.t * 5 + pd.x) > 0.7) ctx.fillRect(Math.round(pd.x) - 2 + Math.round(Math.sin(pd.x) * 3), groundY, 1, 1);
      }
      ctx.globalAlpha = 1;
      // Projektile
      for (const p of vs.projectiles) {
        if (p.delay > 0 || p.melee || p.quiet) continue;
        if (hd) {
          // Neue Grafik: Gegner-Geschosse als weiche Leuchtspuren statt Pixelquadrate
          if (p.enemyShot) {
            const L = p.big ? 16 : 10;
            glowLine(ctx, [[p.x, p.y], [p.x + L, p.y]], p.color, 0.95, p.big ? 2.6 : 1.6, null);
            glow(ctx, p.x, p.y, p.big ? 6 : 4, p.color, 0.8);
            glow(ctx, p.x, p.y, 1.6, '#ffffff', 0.9);
            continue;
          }
          if (p.enemyShell) {
            glow(ctx, p.x - p.vx * 0.03, p.y - p.vy * 0.03, 4, p.color, 0.5);
            glow(ctx, p.x, p.y, 5, p.color, 0.8);
            glow(ctx, p.x, p.y, 1.8, '#ffffff', 0.9);
            continue;
          }
          if (p.enemyBeam !== undefined) {
            const a = Math.min(1, p.enemyBeam * 6);
            glowLine(ctx, [[0, p.y], [p.x, p.y]], p.color, a, 6, null);
            glowLine(ctx, [[0, p.y], [p.x, p.y]], '#ffffff', a, 1.8, null);
            glow(ctx, p.x, p.y, 9, p.color, a * 0.8);
            continue;
          }
          if (p.shockwave) {
            glow(ctx, p.x, groundY - 2, 7, p.color, 0.7);
            glowLine(ctx, [[p.x, groundY - 7], [p.x + 2, groundY - 1]], '#ffffff', 0.6, 1, null);
            continue;
          }
          // Übrige Geschosse (Bonus-Schüsse, Luftschläge) ebenfalls weich, keine Pixelstriche in der neuen Grafik
          if (p.airBomb) {
            glow(ctx, p.x, p.y, 3.5, '#ff7a2a', 0.6);
            ctx.fillStyle = '#2a2d36';
            ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.2, 1.4, 0.4, 0, Math.PI * 2); ctx.fill();
            continue;
          }
          if (p.beam !== undefined) {
            const a = Math.min(1, p.beam * 8);
            glowLine(ctx, [[p.x, p.y], [p.tx, p.y]], p.color, a, 2.6, null);
            glowLine(ctx, [[p.x, p.y], [p.tx, p.y]], '#ffffff', a, 0.9, null);
            continue;
          }
          glowLine(ctx, [[p.x - (p.big ? 9 : 6), p.y], [p.x, p.y]], p.color, 0.95, p.big ? 2 : 1.3, null);
          glow(ctx, p.x, p.y, p.big ? 5 : 3, p.color, 0.7);
          continue;
        }
        if (p.airBomb) {
          ctx.fillStyle = '#2a2d36';
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 2);
          ctx.fillStyle = '#ff7a2a';
          ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 1, 1);
          continue;
        }
        if (p.shockwave) {
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x) - 2, groundY - 3, 3, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x) - 1, groundY - 2, 1, 1);
          continue;
        }
        if (p.enemyShell) {
          ctx.fillStyle = p.toxic ? '#2a4a18' : '#3a3030';
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 1);
          ctx.globalAlpha = 0.5;
          ctx.fillRect(Math.round(p.x - p.vx * 0.03), Math.round(p.y - p.vy * 0.03), 1, 1);
          ctx.globalAlpha = 1;
          continue;
        }
        if (p.enemyBeam !== undefined) {
          const a = Math.min(1, p.enemyBeam * 6);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(0, Math.round(p.y) - 3, Math.round(p.x), 7);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, Math.round(p.y) - 1, Math.round(p.x), 3);
          ctx.globalAlpha = 1;
          continue;
        }
        if (p.enemyShot) {
          const s = p.big ? 2 : 1;
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - (s - 1), 5 * s, s + (s > 1 ? 1 : 0));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), s, 1);
          continue;
        }
        if (p.beam !== undefined) {
          const len = Math.round(p.tx - p.x);
          ctx.globalAlpha = Math.min(1, p.beam * 8);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, len, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), len, 1);
          ctx.globalAlpha = 1;
        } else if (p.big) {
          // Überladung: leuchtendes Geschoss mit weichem Schweif
          glow(ctx, p.x, p.y + 0.5, 6, p.color, 0.7);
          glowLine(ctx, [[p.x - 7, p.y + 0.5], [p.x, p.y + 0.5]], p.color, 0.95, 1.6);
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y), 4, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }

      fxSky(ctx, S);
      playEvents(S, b.fx, say);

      for (const p of vs.particles) {
        if (p.soft || hd) {
          // Bonus-Partikel: weich und rund statt Pixelquadrate
          const a = Math.min(1, p.life * 3);
          const s = p.size ?? 1;
          glow(ctx, p.x, p.y, s * 2.6 + 1, p.color, a * 0.45);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          if (p.plus) {
            ctx.fillRect(p.x - 0.5, p.y - 1.6, 1, 3.2);
            ctx.fillRect(p.x - 1.6, p.y - 0.5, 3.2, 1);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, s * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, p.life * 3);
        if (p.plus) {
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3);
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
        } else {
          const s = p.size ?? 1;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
        }
      }
      ctx.globalAlpha = 1;

      for (const n of vs.numbers) {
        ctx.globalAlpha = Math.min(1, n.life * 3);
        drawText(ctx, n.text, n.x, n.y, n.color);
      }
      ctx.globalAlpha = 1;

      if (vs.trans) drawSnapshotWipe(ctx, canvas, vs.trans);
      // Schwarzblende beim Zonenwechsel: schnell zu, kurz schwarz, dann wieder auf
      if (vs.fade) {
        vs.fade.t += rawDt;
        const t = vs.fade.t;
        const k = t < 0.22 ? t / 0.22 : t < 0.34 ? 1 : 1 - (t - 0.34) / 0.3;
        if (t > 0.64) vs.fade = null;
        else {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = Math.max(0, Math.min(1, k));
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
        }
      }
    };
    const stopLoop = startLoop(frame, { onError: () => { last = performance.now(); } });
    return () => {
      stopLoop();
      window.removeEventListener('nv-veh-arrival', onArrival);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="pixel-scene" ref={wrapRef}>
      <canvas ref={canvasRef} />
      <div className="boss-callout" ref={calloutRef} />
      {bonusList.length > 0 && (
        <div className="bonus-bar" aria-label="Aktive Boni">
          {bonusList.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`bonus-chip ${e.kind}`}
              title={`${e.name}: ${e.text}`}
              onClick={() => showBonus(e)}
            >
              {e.icon}
            </button>
          ))}
        </div>
      )}
      {bonusInfo && <div className="bonus-info" key={bonusInfo.id + bonusInfo.at}><b>{bonusInfo.name}</b> {bonusInfo.text}</div>}
    </div>
  );
}
