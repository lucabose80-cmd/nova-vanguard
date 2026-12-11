import { useEffect, useState } from 'react';

/** Einführungskarte: wenige Schritte, überspringbar. Hebt per data-guide den passenden Knopf hervor. */
export default function GuideCard({ guide, onTab, onDone, onSkipAll }) {
  const [i, setI] = useState(0);
  const step = guide.steps[Math.min(i, guide.steps.length - 1)];
  const last = i >= guide.steps.length - 1;
  useEffect(() => {
    if (step.tab) onTab?.(step.tab);
    if (step.sheet) setTimeout(() => window.dispatchEvent(new CustomEvent('nv-guide-sheet', { detail: { sheet: step.sheet } })), 120);
    document.body.dataset.guideTarget = step.target ?? '';
    const t = setTimeout(() => {
      document.querySelector(`[data-guide="${step.target}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }, 450);
    return () => { clearTimeout(t); delete document.body.dataset.guideTarget; };
  }, [guide.id, i]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="guide-card" role="dialog" aria-label={guide.title}>
      <div className="guide-head">
        <b>{guide.icon} {guide.title}</b>
        <span className="muted">{i + 1}/{guide.steps.length}</span>
      </div>
      <div className="guide-text">{step.text}</div>
      <div className="guide-actions">
        <button className="btn btn-small btn-ghost" onClick={onDone}>Überspringen</button>
        <button className="btn btn-small btn-primary" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Verstanden' : 'Weiter'}</button>
      </div>
      <button className="guide-off" onClick={onSkipAll}>Keine Einführungen mehr</button>
    </div>
  );
}
