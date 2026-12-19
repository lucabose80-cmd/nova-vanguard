import * as G from '../game/engine.js';
import { ATTACK_KINDS } from '../game/data.js';
import { fmt } from './format.js';

const pct = (x) => `${Math.round(x * 100)} %`;

/**
 * Boss-Aufklärung: zeigt die Angriffe des Gebietsbosses, wogegen das aktuelle Team
 * einen Konter hat und wie lange es durchhält.
 */
export default function BossIntel({ game, boss }) {
  const ts = G.teamStats(game);
  const report = G.threatReport(boss.attacks, boss.atk, ts);
  const net = report.dps - ts.heal;
  const holds = net <= 0 ? Infinity : ts.hp / net;
  const needs = (ts.bossAtk * report.dmgFactor) > 0 ? boss.hp / (ts.bossAtk * report.dmgFactor) : Infinity;
  const verdict = holds >= needs * 1.1 ? 'ok' : holds >= needs * 0.7 ? 'close' : 'bad';
  const countered = report.rows.filter((r) => r.countered).length;

  return (
    <div className="boss-intel">
      <div className="intel-head">
        <b>🔎 Aufklärung: {boss.icon} {boss.name}</b>
        <span className="muted">Konter {countered}/{report.rows.length}</span>
      </div>
      <ul>
        {report.rows.map((r) => {
          const k = ATTACK_KINDS[r.attack.kind];
          let effect;
          if (r.attack.kind === 'plating') effect = r.reduction > 0 ? `Durchschlag ${pct(r.reduction)}` : 'kein Durchschlag';
          else if (r.attack.kind === 'charge') effect = r.result.interrupted ? 'wird unterbrochen' : `trifft ${fmt(r.result.dmg)}${r.reduction > 0 ? ` (−${pct(r.reduction)})` : ''}`;
          else effect = `${fmt(r.result.dmg + (r.result.dot ? r.result.dot.dps * r.result.dot.dur : 0))} Schaden${r.reduction > 0 ? ` (−${pct(r.reduction)})` : ''}`;
          return (
            <li key={r.id} className={r.countered ? 'intel-row ok' : 'intel-row'}>
              <span className="intel-icon">{k.icon}</span>
              <span className="intel-body">
                <b>{r.attack.name}</b> <span className="muted">{k.name}</span> {r.countered ? '✅' : '❌'}
                <br />
                <small>
                  {effect}
                  {r.sources.length > 0 ? ` · durch ${[...new Set(r.sources)].join(', ')}` : ` · Konter: ${ts.fleet ? k.fleetCounter : k.counter}`}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <div className={`intel-verdict ${verdict}`}>
        {verdict === 'ok' && '✔ Dein Trupp sollte den Boss schaffen.'}
        {verdict === 'close' && '⚠ Knapp. Passende Konter oder Upgrades helfen.'}
        {verdict === 'bad' && '✖ Zu schwach. Stell Konter auf oder rüste auf.'}
        <small className="muted"> Boss macht {fmt(report.dps)}/s (ohne Konter {fmt(report.rawDps)}/s)</small>
      </div>
    </div>
  );
}
