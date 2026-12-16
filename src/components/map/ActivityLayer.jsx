import { useState } from 'react';
import { fmtDuration } from '../format.js';
import Sheet from '../Sheet.jsx';
import { Pill } from '../ui.jsx';

const COLOR = { ground: '#3ee0ff', cruiser: '#3ee0ff', jump: '#3ee0ff', siege: '#ffd060', retreat: '#9aa6b8', incoming: '#ff5a4a' };
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Eine Bewegung als Linie mit Punkt (Fortschritt) und Zeit. */
function Move({ a, p0, p1 }) {
  const col = COLOR[a.kind];
  const t = a.progress ?? 0.5;
  const dot = lerp(p0, p1, t);
  const ang = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
  return (
    <g className={`act act-${a.kind}`} pointerEvents="none">
      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={col} strokeWidth="1.6" strokeDasharray="5 4" opacity="0.8" className="act-line" />
      <line x1={p0.x} y1={p0.y} x2={dot.x} y2={dot.y} stroke={col} strokeWidth="2.6" opacity="0.95" />
      <g transform={`translate(${dot.x} ${dot.y}) rotate(${ang})`}>
        <path d="M7,0 L-5,-5 L-2,0 L-5,5 Z" fill={col} stroke="#000" strokeWidth="1" />
      </g>
      <text x={dot.x} y={dot.y - 9} textAnchor="middle" className="act-time">{a.icon} {fmtDuration(Math.ceil(a.left))}</text>
    </g>
  );
}

/** Warnring um ein Ziel mit Feindanflug. */
function Alarm({ a, at, r }) {
  return (
    <g className={`act act-${a.kind}`} pointerEvents="none">
      <circle cx={at.x} cy={at.y} r={r} fill="none" stroke={COLOR[a.kind]} strokeWidth="2.5" className="act-pulse" />
      <text x={at.x} y={at.y - r - 4} textAnchor="middle" className="act-time hot">{a.icon} {fmtDuration(Math.ceil(a.left))}</text>
    </g>
  );
}

/** Systemkarte: Bewegungen zu/von den Planeten dieses Systems. bodies: [{key,x,y,size}], sun: {x,y}, corner: Eintrittspunkt von außen. */
export function SystemActivity({ list, sysId, bodies, sun, corner }) {
  const by = (pid) => bodies.find((b) => b.key === pid);
  return (
    <g className="sm-activity">
      {list.map((a) => {
        const b = a.pid ? by(a.pid) : null;
        if (!b) return null;
        if (a.kind === 'incoming') return <Alarm key={a.id} a={a} at={b} r={b.size + 10} />;
        const other = a.from === a.to ? sun : corner;
        const [p0, p1] = a.kind === 'retreat' ? [b, other] : [other, b];
        return <Move key={a.id} a={a} p0={p0} p1={p1} />;
      })}
    </g>
  );
}

/** Galaxiekarte: Flug von System zu System, Feindanflug als Ring um das Zielsystem. */
export function GalaxyActivity({ list, at, bySys }) {
  return (
    <g className="gal-activity">
      {list.map((a) => {
        const to = bySys(a.to);
        if (!to) return null;
        const p1 = at(to);
        if (a.kind === 'incoming') return <Alarm key={a.id} a={a} at={p1} r={26} />;
        const from = bySys(a.from);
        if (!from) return null;
        const p0 = at(from);
        if (a.from === a.to) return <Alarm key={a.id} a={a} at={p1} r={26} />;
        return <Move key={a.id} a={a} p0={p0} p1={p1} />;
      })}
    </g>
  );
}

/** Streifen über der Karte: laufende Einsätze als Chips mit Fortschritt; Antippen öffnet das Zielsystem. */
export default function ActivityStrip({ list, onOpen }) {
  if (!list.length) return null;
  return (
    <div className="act-strip" role="list" aria-label="Laufende Einsätze">
      {list.map((a) => (
        <button key={a.id} role="listitem" className={`act-chip ${a.kind}`} onClick={() => onOpen(a)}>
          <span className="act-chip-top">
            <span>{a.icon}</span>
            <span className="act-chip-label">{a.label}</span>
            <b>{fmtDuration(Math.ceil(a.left))}</b>
          </span>
          {a.progress != null && <span className="act-bar"><i style={{ width: `${Math.round(a.progress * 100)}%` }} /></span>}
        </button>
      ))}
    </div>
  );
}

/** Eine Pille für alle laufenden Einsätze (Redesign): Anzahl + nächste Restzeit; Antippen zeigt die Liste. */
export function ActivityPill({ list, onOpen }) {
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  const next = Math.min(...list.map((a) => a.left ?? Infinity));
  const hot = list.some((a) => a.kind === 'incoming');
  return (
    <>
      <Pill icon={hot ? '🚨' : '🚀'} tone={hot ? 'alert' : 'info'} onClick={() => setOpen(true)} aria-label="Laufende Einsätze">
        {list.length}{Number.isFinite(next) ? ` · ${fmtDuration(Math.ceil(next))}` : ''}
      </Pill>
      {open && (
        <Sheet title="🚀 Laufende Einsätze" onClose={() => setOpen(false)}>
          <div className="act-list">
            {list.map((a) => (
              <button key={a.id} className={`act-chip ${a.kind}`} onClick={() => { setOpen(false); onOpen(a); }}>
                <span className="act-chip-top">
                  <span>{a.icon}</span>
                  <span className="act-chip-label">{a.label}</span>
                  <b>{fmtDuration(Math.ceil(a.left))}</b>
                </span>
                {a.progress != null && <span className="act-bar"><i style={{ width: `${Math.round(a.progress * 100)}%` }} /></span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
