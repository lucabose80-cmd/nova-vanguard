// Gemeinsame Zeichenschleife für alle Pixelszenen (Kampf, Lager, Raumschlacht, Zwischensequenz).
// Ein Fehler in einem Bild (z. B. fehlende Animation einer Figur) darf nie die Schleife beenden:
// jedes Bild läuft in try/catch, die Schleife plant IMMER das nächste Bild. Nach wiederholten Fehlern
// wird nur noch selten neu versucht, damit nichts hängt oder die Konsole flutet.
export function startLoop(body, { onError } = {}) {
  let raf = 0, stopped = false, fails = 0, nextTry = 0;
  const tick = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    if (fails >= 3 && now < nextTry) return;
    try {
      body(now);
      fails = 0;
    } catch (e) {
      fails += 1;
      nextTry = now + 1000;
      if (fails === 1) { try { onError?.(e); } catch { /* ignore */ } if (typeof console !== 'undefined') console.error('[scene]', e); }
    }
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
