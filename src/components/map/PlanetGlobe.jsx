import { useEffect, useMemo, useRef, useState } from 'react';
import { mix } from '../../pixel/biomes.js';
import { iconUrl } from '../../pixel/icons.js';
import { globeCells, globeProject } from './mapLayout.js';

const S = 360;
const TILT = 22;

/**
 * Drehbarer Globus. regions: [{ id, name, base (Hex), lib (0..1 oder null), tint (Hex oder null), locked, label, here }]
 * markers: [{ key, region | lat+lon, icon (Emoji), nest (bool), title, big }]. Wischen dreht, Tippen wählt ein Gebiet.
 * look (optional, Planetentyp aus planetData.js): bands = Wolkenbänder nach Breitengrad, rings = Ringfarbe, glow = Leuchten.
 */
export default function PlanetGlobe({ seedId, regions, markers = [], selected, onSelect, aria, look }) {
  const ids = regions.map((r) => r.id);
  const geo = useMemo(() => globeCells(seedId, ids), [seedId, ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = Object.fromEntries(regions.map((r) => [r.id, r]));
  const focus = (id) => {
    const g = geo.regions.find((x) => x.id === id);
    return g ? { yaw: -g.lon, tilt: Math.max(-35, Math.min(35, g.lat * 0.5)) + TILT * 0.5 } : { yaw: 0, tilt: TILT };
  };
  const [view, setView] = useState(() => focus(selected ?? ids[0]));
  const drag = useRef(null);
  const anim = useRef(0);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * (look?.rings ? 0.31 : 0.43); // mit Ringen kleiner, damit die Ringe ins Bild passen

  // Beim Wählen eines Gebiets sanft dorthin drehen
  const turnTo = (id) => {
    const goal = focus(id);
    cancelAnimationFrame(anim.current);
    const step = () => {
      let done = false;
      setView((v) => {
        let dy = ((goal.yaw - v.yaw + 540) % 360) - 180;
        const dt = goal.tilt - v.tilt;
        if (Math.abs(dy) < 0.6 && Math.abs(dt) < 0.6) {
          done = true;
          return goal;
        }
        return { yaw: v.yaw + dy * 0.2, tilt: v.tilt + dt * 0.2 };
      });
      if (!done) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const pick = (id) => {
    onSelect(id);
    turnTo(id);
  };

  const onDown = (e) => {
    cancelAnimationFrame(anim.current);
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    setView((v) => ({ yaw: v.yaw + dx * 0.6, tilt: Math.max(-55, Math.min(55, v.tilt + dy * 0.4)) }));
  };
  const onUp = () => {
    // moved bleibt kurz lesbar, damit der folgende Klick auf ein Feld ignoriert wird
    setTimeout(() => (drag.current = null), 0);
  };
  const tap = (id) => {
    if (drag.current?.moved) return;
    pick(id);
  };

  // Ringe neigen sich mit dem Blickwinkel: flach von der Seite, offen von oben
  const ring = look?.rings ? { rx: R * 1.5, ry: Math.max(4, R * 1.5 * Math.abs(Math.sin((view.tilt * Math.PI) / 180))), w: R * 0.16, rot: -8 } : null;
  const P = (lat, lon) => globeProject(lat, lon, view.yaw, view.tilt, R, cx, cy);
  const polys = [];
  for (const c of geo.cells) {
    const mid = P(c.latc, c.lonc);
    if (mid.z < 0.02) continue;
    const st = byId[c.region];
    if (!st) continue;
    let fill;
    // Gasriese: Wolkenbänder nach Breitengrad statt einer Grundfarbe
    const base = look?.bands ? mix(look.bands[Math.min(look.bands.length - 1, Math.floor(((c.latc + 90) / 180) * look.bands.length))], st.base, 0.3) : st.base;
    if (st.locked) fill = mix(base, '#05070f', 0.7);
    else if (st.lib == null) fill = st.tint ? mix(base, st.tint, 0.5) : base;
    else if (c.order <= st.lib) fill = mix(base, st.tint ?? '#3ee0ff', 0.4);
    else fill = mix(base, '#7a1420', 0.45);
    const corners = [P(c.lat0, c.lon0), P(c.lat0, c.lon1), P(c.lat1, c.lon1), P(c.lat1, c.lon0)];
    polys.push({ c, st, fill, mid, pts: corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), corners });
  }
  // Kanten zu fremden Gebieten: oben (lat1), unten (lat0), links (lon0), rechts (lon1)
  const edges = [];
  for (const { c, corners } of polys) {
    // corners: 0=(lat0,lon0) 1=(lat0,lon1) 2=(lat1,lon1) 3=(lat1,lon0)
    const seg = [[2, 3], [0, 1], [3, 0], [1, 2]];
    c.edge.forEach((e, k) => e && edges.push({ a: corners[seg[k][0]], b: corners[seg[k][1]], k: `${c.b}-${c.i}-${k}` }));
  }

  const marks = markers
    .map((m) => {
      const g = m.region ? geo.regions.find((x) => x.id === m.region) : null;
      const lat = m.lat ?? (g ? g.lat + (m.dlat ?? 0) : 0);
      const lon = m.lon ?? (g ? g.lon + (m.dlon ?? 0) : 0);
      return { ...m, p: P(lat, lon) };
    })
    .filter((m) => m.p.z > 0.12);
  const lw = (g, st) => Math.max(((st.short ?? st.name).length + 2) * 7.2, String(st.label ?? '').length * 5.2) + 12;
  const labels = geo.regions.map((g) => ({ g, p: P(g.lat, g.lon) })).filter((l) => l.p.z > 0.3 && byId[l.g.id]);

  return (
    <svg
      viewBox={`0 0 ${S} ${S}`}
      className="pm-svg pg-svg"
      role="img"
      aria-label={aria}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      style={{ touchAction: 'pan-y' }}
    >
      <defs>
        {ring && (
          <>
            {/* Hälfte hinter dem Planeten (oben, wenn man von oben schaut) und davor */}
            <clipPath id={`gr-back-${seedId}`}><rect x="0" y={view.tilt >= 0 ? 0 : cy} width={S} height={cy} /></clipPath>
            <clipPath id={`gr-front-${seedId}`}><rect x="0" y={view.tilt >= 0 ? cy : 0} width={S} height={cy} /></clipPath>
          </>
        )}
        <clipPath id={`gg-${seedId}`}><circle cx={cx} cy={cy} r={R} /></clipPath>
        <radialGradient id={`gs-${seedId}`} cx="0.36" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.8" />
        </radialGradient>
        <radialGradient id={`ga-${seedId}`}>
          <stop offset="0.86" stopColor="#3ee0ff" stopOpacity="0" />
          <stop offset="0.94" stopColor="#3ee0ff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#3ee0ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={R * 1.12} fill={`url(#ga-${seedId})`} pointerEvents="none" />
      {look?.glow && <circle cx={cx} cy={cy} r={R * 1.2} fill={look.glow} opacity="0.14" pointerEvents="none" />}
      {ring && <ellipse cx={cx} cy={cy} rx={ring.rx} ry={ring.ry} fill="none" stroke={look.rings} strokeOpacity="0.4" strokeWidth={ring.w} transform={`rotate(${ring.rot} ${cx} ${cy})`} clipPath={`url(#gr-back-${seedId})`} pointerEvents="none" />}
      <circle cx={cx} cy={cy} r={R} fill="#05070f" />
      <g clipPath={`url(#gg-${seedId})`}>
        {polys.map(({ c, st, fill, pts }) => (
          <polygon
            key={`${c.b}-${c.i}`}
            points={pts}
            fill={fill}
            stroke={fill}
            strokeWidth="0.5"
            className={`pm-cell ${c.region === selected ? 'sel' : ''}`}
            onClick={() => tap(st.id)}
          />
        ))}
        {edges.map((e) => (
          <line key={e.k} x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} className="pm-border" pointerEvents="none" />
        ))}
        <circle cx={cx} cy={cy} r={R} fill={`url(#gs-${seedId})`} pointerEvents="none" />
      </g>
      {ring && <ellipse cx={cx} cy={cy} rx={ring.rx} ry={ring.ry} fill="none" stroke={look.rings} strokeOpacity="0.85" strokeWidth={ring.w} transform={`rotate(${ring.rot} ${cx} ${cy})`} clipPath={`url(#gr-front-${seedId})`} pointerEvents="none" />}
      {labels.map(({ g, p }) => {
        const st = byId[g.id];
        return (
          <g key={g.id} className={`pm-label ${g.id === selected ? 'sel' : ''}`} onClick={() => tap(g.id)} opacity={Math.min(1, (p.z - 0.3) * 3)}>
            <rect x={p.x - lw(g, st) / 2} y={p.y - 19} width={lw(g, st)} height="41" rx="5" />
            <text x={p.x} y={p.y - 1} textAnchor="middle" className="pm-name">
              {st.locked ? '🔒 ' : st.done ? '✓ ' : ''}
              {(st.short ?? st.name).toUpperCase()}
            </text>
            <text x={p.x} y={p.y + 12} textAnchor="middle" className="pm-pct">{st.label}</text>
            {st.here && <path d={`M${p.x},${p.y - 21} l-6,-9 h12 Z`} className="zn-squad" />}
          </g>
        );
      })}
      {marks.map((m) => (
        <g key={m.key} className="pg-mark" onClick={() => m.region && tap(m.region)} opacity={Math.min(1, (m.p.z - 0.12) * 4)}>
          <title>{m.title}</title>
          {m.sprite && iconUrl(m.sprite) ? (
            <>
              <circle cx={m.p.x} cy={m.p.y} r={23} className="pg-mark-bg" style={m.color ? { stroke: m.color } : undefined} />
              <image href={iconUrl(m.sprite)} x={m.p.x - 21} y={m.p.y - 21} width="42" height="42" style={{ imageRendering: 'pixelated' }} />
              {m.tag && (
                <g pointerEvents="none">
                  <rect x={m.p.x - m.tag.length * 3.6 - 4} y={m.p.y + 24} width={m.tag.length * 7.2 + 8} height="13" rx="3" className="pg-tag-bg" style={m.color ? { stroke: m.color } : undefined} />
                  <text x={m.p.x} y={m.p.y + 34} textAnchor="middle" className="pg-tag">{m.tag}</text>
                </g>
              )}
            </>
          ) : (
            <>
              <circle cx={m.p.x} cy={m.p.y} r={19} fill="transparent" className="pg-mark-bg" style={{ fill: 'transparent', stroke: 'none' }} />
              <circle cx={m.p.x} cy={m.p.y} r={m.big ? 12 : 9} className="pg-mark-bg" style={m.color ? { stroke: m.color } : undefined} />
              {m.nest && iconUrl('nest') ? (
                <image href={iconUrl('nest')} x={m.p.x - 8} y={m.p.y - 8} width="16" height="16" style={{ imageRendering: 'pixelated' }} />
              ) : (
                <text x={m.p.x} y={m.p.y + (m.big ? 5 : 4)} textAnchor="middle" fontSize={m.big ? 14 : 11}>{m.icon}</text>
              )}
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
