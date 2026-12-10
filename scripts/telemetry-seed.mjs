#!/usr/bin/env node
// Erzeugt synthetische Telemetrie-Sitzungen zum Testen der Auswertung (keine echten Daten).
//   node scripts/telemetry-seed.mjs --out demo.json [--players 40]
//   node scripts/telemetry-seed.mjs --emulator 127.0.0.1:8080 --project demo-nv [--players 40]
import fs from 'node:fs';
import { zoneKey } from '../src/game/engine.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const N = Number(opt('players', 40));
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const DAY = 86400e3, T0 = Date.UTC(2027, 0, 1);
const ORIGINS = ['terran', 'android', 'xeno', 'pirate'];
const CLASSES = ['soldier', 'guardian', 'medic', 'sniper', 'engineer', 'hunter'];
const SECONDS_PER_ZONE = (a) => [75, 120, 270, 495, 810][a] ?? 900; // Zielkurve

const docs = [];
for (let i = 0; i < N; i++) {
  const cid = `demo${i}`;
  const first = T0 + Math.floor(rnd() * 5 * DAY);
  const skill = 0.6 + rnd() * 1.2; // >1 langsamer
  const quitAt = rnd() < 0.5 ? 20 + Math.floor(rnd() * 8) : 20 + Math.floor(rnd() * 100); // viele geben bei Gebiet 2 (Z ~21-28) auf
  let active = 0, frontier = 0, day = 0, n = 0;
  while (frontier < quitAt && n < 40) {
    const startedAt = first + day * DAY + Math.floor(rnd() * 20) * 3600e3;
    const length = 600 + rnd() * 2400;
    const milestones = [];
    const losses = {};
    let used = 0;
    while (true) {
      const a = Math.floor(frontier / 20);
      let need = SECONDS_PER_ZONE(a) * skill * (a === 1 && frontier % 20 > 15 ? 3 : 1);
      if (used + need > length || frontier >= quitAt) break;
      used += need; active += need; frontier++;
      milestones.push({ n: frontier, t: Math.round((startedAt - first) / 1000 + used), a: Math.round(active) });
      if (frontier % 20 === 0) losses[zoneKey('p1', `r${a + 1}`, 20)] = Math.floor(rnd() * (a === 1 ? 6 : 2));
    }
    active += Math.max(0, length - used);
    docs.push({
      schema: 1, cid, sid: `${cid}-s${n}`, appVersion: '0.9.32', platform: rnd() < 0.7 ? 'touch' : 'pc',
      startedAt, sinceInstall: Math.round((startedAt - first) / 1000), activeSec: Math.round(length), activeTotal: Math.round(active - length),
      counters: { kills: Math.round(length * 2), rallies: rnd() < 0.5 ? Math.floor(rnd() * 5) : 0, daily: rnd() < 0.4 ? 1 : 0 },
      features: rnd() < 0.2 ? { autoUpgradeOn: 1 } : {}, milestones,
      bossLosses: Object.fromEntries(Object.entries(losses).filter(([, v]) => v > 0)),
      team: Array.from({ length: 4 }, () => `${ORIGINS[Math.floor(rnd() * 4)]}:${CLASSES[Math.floor(rnd() * 6)]}:-`).sort(),
      end: { frontier, at: `p1-r${Math.floor(frontier / 20) + 1}-z${(frontier % 20) + 1}`, avgLevel: 5 + frontier, maxLevel: 8 + frontier, credits: 3, roster: 6 },
      sinceInstallEnd: Math.round((startedAt - first) / 1000 + length), activeTotalEnd: Math.round(active), updatedAt: startedAt + length * 1000,
    });
    day += rnd() < 0.6 ? 1 : 1 + Math.floor(rnd() * 3);
    n++;
  }
}

const toFs = (v) => {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFs) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
};

const emu = opt('emulator');
if (emu) {
  const project = opt('project', 'demo-nv');
  for (const d of docs) {
    const res = await fetch(`http://${emu}/v1/projects/${project}/databases/(default)/documents/telemetry/${d.sid}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: toFs(d).mapValue.fields }),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  }
  console.log(`${docs.length} Sitzungen in den Emulator geschrieben`);
} else {
  fs.writeFileSync(opt('out', 'telemetry-demo.json'), JSON.stringify(docs));
  console.log(`${docs.length} Sitzungen von ${N} Spielern`);
}
