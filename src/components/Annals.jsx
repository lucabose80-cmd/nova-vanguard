import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Sheet from './Sheet.jsx';
import * as ST from '../game/story.js';
import { getNews, onNewsList, newsText, newsIcon } from '../game/news.js';
import { annals, annalScene, ANNALS_NAME } from '../game/annals.js';

const SHOWN = 5;

/** Knopf, der die Annalen öffnet (für Saison-Fenster und Optionen). */
export function AnnalsButton({ game, actions, className = 'btn btn-small' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} style={{ minHeight: 40 }} onClick={() => setOpen(true)}>📖 {ANNALS_NAME}</button>
      {open && createPortal(<AnnalsSheet game={game} actions={actions} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** Story-Archiv: eine Saison nach der anderen, jeweils zum Aufklappen, mit Ehrentiteln und Wiedergabe. */
export function AnnalsSheet({ game, actions, onClose }) {
  const [now] = useState(Date.now);
  const [openKey, setOpenKey] = useState(null);
  const [all, setAll] = useState(false);
  const [news, setNews] = useState(getNews);
  useEffect(() => onNewsList(setNews), []);
  const list = annals(game, now);
  const shown = all ? list : list.slice(0, SHOWN);
  const play = (e) => actions.replayScene?.(annalScene(e));
  return (
    <Sheet title={`📖 ${ANNALS_NAME}`} onClose={onClose}>
      <div className="annals">
        <p className="muted">{ST.newcomerIntro(game, now)}</p>
        <button className="btn btn-small btn-ghost" style={{ minHeight: 40 }} onClick={() => actions.replayCutscene?.()}>▶ Aktuelles Kapitel</button>
        {news.length > 0 && (
          <div className="annals-news">
            <b>📡 Meldungen der Galaxie</b>
            {news.slice(0, 6).map((n) => <p key={n.id} className="muted">{newsIcon(n)} {newsText(n)}</p>)}
          </div>
        )}
        {list.length === 0 && <p className="muted">Noch ist kein Jahr vergangen. Die Annalen füllen sich mit der ersten Verheerung.</p>}
        {shown.map((e) => {
          const open = openKey === e.key;
          return (
            <div key={e.key} className={`annals-entry ${open ? 'open' : ''}`}>
              <button className="annals-head" aria-expanded={open} onClick={() => setOpenKey(open ? null : e.key)}>
                <b>{e.year} NZ · {e.title}</b>
                {e.outcomeLabel && !e.prehistory && <span className={`outcome o${e.outcome ?? 'x'}`}>{e.outcomeLabel}</span>}
                <span className="annals-caret">{open ? '▾' : '▸'}</span>
              </button>
              {open && (
                <div className="annals-body">
                  <p>{e.text}</p>
                  {(e.honors ?? []).map((h) => (
                    <p key={h.id} className={`annals-honor ${h.you ? 'you' : ''}`}>
                      <b>{h.icon} {h.title}</b>{h.you ? ' · du' : ''}<br />{h.line}
                    </p>
                  ))}
                  {e.fallenLine && <p className="muted">🕯 {e.fallenLine}</p>}
                  {!e.prehistory && !e.witnessed && <p className="muted">Das geschah vor deiner Zeit.</p>}
                  <button className="btn btn-small" style={{ minHeight: 40 }} onClick={() => play(e)}>▶ Abspielen</button>
                </div>
              )}
            </div>
          );
        })}
        {!all && list.length > SHOWN && <button className="btn btn-small btn-ghost" style={{ minHeight: 40 }} onClick={() => setAll(true)}>Ältere Einträge ({list.length - SHOWN})</button>}
      </div>
    </Sheet>
  );
}
