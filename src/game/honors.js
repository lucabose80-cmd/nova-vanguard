// Ehrentitel der Saisons: wer hat sich bei einer Verheerung hervorgetan? Keine Ranglisten, keine Plätze:
// Wer in einer Disziplin deutlich herausragt, bekommt einen Ehrennamen und eine Zeile in der Chronik.
//
// Datenquelle austauschbar: Kompanien = [{ id, name, you?, pl?, stats: { points, bastionHours, donated, scouts, raids } }].
// Lokal liefert die Quelle deine eigenen Werte (Saison-Archiv) plus Stellvertreter-Rivalen (feste Zufallswerte je Saison).
// Echte Spieler (Firebase) später: setHonorSource((state, seasonId) => Kompanien). Der Spielleiter (docs/spielleiter.md)
// kann in WORLD_CHRONICLE[id] direkt `companies` (Werte echter Kompanien) oder fertige `honors` eintragen.
import * as S from './season.js';
import { WORLD_CHRONICLE } from './chronicleData.js';
import { GHOSTS } from './siege.js';

/**
 * Ehrentitel. stat = Zahl, die verglichen wird; min = Mindestwert, damit überhaupt ein Titel vergeben wird;
 * lead = wie weit der Beste über dem Schnitt der anderen liegen muss ("überproportional").
 * lines: Varianten, {who} = Name, {v:sg|pl} = Verb in der Einzahl/Mehrzahl (Kompaniename kann Plural sein).
 */
export const HONORS = [
  { id: 'defense', icon: '🛡️', title: 'Schildmarschall', role: 'Anführer der Verteidigung', stat: 'points', min: 20, lead: 1.35, lines: [
    'Die Verteidigung führte {who}: Wo die Wellen am dichtesten kamen, {v:stand|standen} sie in der ersten Reihe.',
    'Als Schildmarschall {v:wird|werden} {who} in den Annalen geführt. Ohne {who} wäre die Front früher gewankt.',
    'An der Spitze der Abwehr {v:marschierte|marschierten} {who}, und die anderen Kompanien richteten sich danach aus.',
  ] },
  { id: 'bastion', icon: '🏰', title: 'Hüter der Bastion', role: 'Bastion getragen', stat: 'bastionHours', min: 24, lead: 1.4, lines: [
    'Die Bastion trug {who}: Tag und Nacht {v:hielt|hielten} sie die Mauern besetzt, wenn andere schliefen.',
    '{who} {v:wurde|wurden} zum Rückgrat der Bastion. Ablösung gab es kaum, und niemand vermisste die Wachen.',
  ] },
  { id: 'supply', icon: '📦', title: 'Zahlmeister der Front', role: 'Versorgung gesichert', stat: 'donated', min: 1000, lead: 1.5, lines: [
    'Die Versorgung sicherte {who}: Munition, Medizin und Sold kamen aus ihren Kassen, als die Depots leer waren.',
    'Ohne die Spenden, die {who} {v:gab|gaben}, wären die Nachschubwege zusammengebrochen. Die Annalen nennen sie Zahlmeister der Front.',
  ] },
  { id: 'scout', icon: '📡', title: 'Auge der Galaxie', role: 'Frühwarnung', stat: 'scouts', min: 6, lead: 1.4, lines: [
    '{who} {v:lauschte|lauschten} auf allen Frequenzen und {v:warnte|warnten} die Front, bevor die Wellen kamen.',
    'Das Auge der Galaxie war {who}: Ihre Funksprüche retteten manchem Trupp das Leben.',
  ] },
  { id: 'raider', icon: '🐺', title: 'Wolf der Sektoren', role: 'Überproportional viele Kompanien angegriffen', stat: 'raids', min: 2, lead: 1.6, lines: [
    'Der Wolf der Sektoren hieß {who}: Ihre Flotten fielen über Stationen der Rivalen her, noch während der Himmel brannte.',
    '{who} {v:suchte|suchten} lieber den Krieg gegen andere Kompanien als gegen den Feind. Ob das klug war, streiten die Alten bis heute.',
  ] },
];
export const honorDef = (id) => HONORS.find((h) => h.id === id);

// Stellvertreter-Rivalen: Mehrzahl-Namen
const PLURAL = new Set(['Nachtfalken', 'Graue Lanzen']);
const ARTICLED = { Nachtfalken: 'die Nachtfalken', 'Graue Lanzen': 'die Grauen Lanzen', 'Orion-Syndikat': 'das Orion-Syndikat' };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** Eigene Werte einer vergangenen Saison aus dem Archiv (oder null, wenn du nicht dabei warst). */
export function ownStats(state, seasonId) {
  const a = (S.getAccount(state).seasons ?? []).find((x) => x.id === seasonId);
  if (!a) return null;
  const st = a.stats ?? {};
  return { points: a.points ?? 0, bastionHours: st.bastionHours ?? 0, donated: st.donated ?? 0, scouts: st.scouts ?? 0, raids: st.raids ?? 0 };
}

/** Lokale Quelle: du plus drei Stellvertreter-Kompanien (Werte fest aus Saison und Name gewürfelt, grob an deine angelehnt). */
export function localCompanies(state, seasonId) {
  const out = [];
  const mine = ownStats(state, seasonId);
  if (mine) out.push({ id: 'you', name: 'deine Kompanie', you: true, stats: mine });
  const ref = mine ?? { points: 60, bastionHours: 80, donated: 4000, scouts: 10, raids: 2 };
  for (const r of GHOSTS) {
    const f = (k, lo, hi) => Math.round(Math.max(0, (ref[k] || 10) * (lo + (hi - lo) * hash(`${seasonId}-${r.id}-${k}`))));
    // Manche Saison schlägt ein Rivale in einer Disziplin besonders aus (Zufall, damit nicht immer du gewinnst)
    const spike = (k) => (hash(`${seasonId}-${r.id}-${k}-spike`) > 0.72 ? 2.4 : 1);
    out.push({
      id: r.id, name: ARTICLED[r.name] ?? `die ${r.name}`, pl: PLURAL.has(r.name),
      stats: {
        points: f('points', 0.5, 1.5) * spike('points'), bastionHours: f('bastionHours', 0.4, 1.5) * spike('bastionHours'),
        donated: f('donated', 0.3, 1.6) * spike('donated'), scouts: f('scouts', 0.4, 1.5) * spike('scouts'), raids: Math.round(f('raids', 0, 2.5) * spike('raids')),
      },
    });
  }
  return out;
}

let source = localCompanies;
/** Datenquelle tauschen (echte Spieler aus Firebase). Ohne Argument zurück zur lokalen Quelle. */
export const setHonorSource = (fn) => { source = fn ?? localCompanies; };

const lowerArt = (w) => (/^(Die|Der|Das|Deine) /.test(w) ? w[0].toLowerCase() + w.slice(1) : w);
const upper = (w) => w[0].toUpperCase() + w.slice(1);
/** Name steht mitten im Satz klein ("die Nachtfalken"), am Satzanfang groß. */
const render = (tpl, who, pl) => tpl
  .replace(/\{v:([^|}]+)\|([^}]+)\}/g, (_, sg, p) => (pl ? p : sg))
  .replace(/\{who\}/g, (_, at, str) => {
    const head = str.slice(0, at).trimEnd();
    return !head || /[.!?:]$/.test(head) ? upper(who) : lowerArt(who);
  });

/** Wer ragt in dieser Disziplin deutlich heraus? (null = niemand, Ehrentitel werden nicht verschenkt) */
export function standout(companies, h) {
  if (companies.length < 2) return null;
  const sorted = [...companies].sort((a, b) => (b.stats?.[h.stat] ?? 0) - (a.stats?.[h.stat] ?? 0));
  const top = sorted[0], v = top.stats?.[h.stat] ?? 0;
  const rest = sorted.slice(1);
  const avg = rest.reduce((s, c) => s + (c.stats?.[h.stat] ?? 0), 0) / rest.length;
  if (v < h.min || v < avg * h.lead || v <= (sorted[1].stats?.[h.stat] ?? 0)) return null;
  return top;
}

/**
 * Ehrentitel einer vergangenen Saison: [{ id, icon, title, role, who, you, line }].
 * WORLD_CHRONICLE[id].honors (vom Spielleiter) ersetzt die Berechnung: [{ honor, who, you?, line? }].
 */
export function honorsOf(state, seasonId) {
  const w = WORLD_CHRONICLE[seasonId] ?? {};
  const out = [];
  if (Array.isArray(w.honors) && w.honors.length) {
    for (const x of w.honors) {
      const h = honorDef(x.honor);
      if (!h || !x.who) continue;
      out.push({ id: h.id, icon: h.icon, title: h.title, role: h.role, who: x.who, you: !!x.you, line: x.line ?? render(h.lines[0], x.who, !!x.pl) });
    }
    return out;
  }
  const companies = (Array.isArray(w.companies) && w.companies.length ? [...w.companies, ...localCompanies(state, seasonId).filter((c) => c.you)] : source(state, seasonId)) ?? [];
  HONORS.forEach((h, i) => {
    const c = standout(companies, h);
    if (!c) return;
    const tpl = h.lines[(seasonId + i) % h.lines.length];
    out.push({ id: h.id, icon: h.icon, title: h.title, role: h.role, who: upper(c.name), you: !!c.you, line: render(tpl, c.name, !!c.pl && !c.you) });
  });
  return out;
}
