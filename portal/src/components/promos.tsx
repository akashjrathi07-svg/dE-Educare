'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type Promo = { id: string; kind: 'banner' | 'popup'; title: string; body: string; cta: string; url: string; places: string[] };

/** Which promo places the current page counts as. */
export function placeOf(path: string) {
  if (path === '/') return 'dashboard';
  if (path.startsWith('/tests') || path.startsWith('/test/')) return 'tests';
  if (path.startsWith('/results')) return 'results';
  if (path.startsWith('/practice')) return 'practice';
  if (path.startsWith('/plans')) return 'plans';
  return null;
}

const ping = (id: string, e: 'view' | 'click' | 'close') => {
  try { navigator.sendBeacon(`/api/promo/${id}?e=${e}`); } catch { /* ignore */ }
};
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/**
 * Banners and pop-ups from Admin → Notifications → Banners & pop-ups, on the pages chosen there.
 * A closed banner stays hidden for the day; a pop-up opens at most once a day, a few seconds after the page loads.
 */
export function Promos({ items }: { items: Promo[] }) {
  const place = placeOf(usePathname());
  const here = place ? items.filter(p => p.places.includes(place)) : [];
  const [hidden, setHidden] = useState<string[]>([]);
  const [popup, setPopup] = useState<Promo | null>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    try { setHidden(items.filter(p => localStorage.getItem('promo-' + p.id) === today()).map(p => p.id)); } catch { /* storage off */ }
  }, [items]);

  const banners = here.filter(p => p.kind === 'banner' && !hidden.includes(p.id)).slice(0, 1);
  useEffect(() => {
    banners.forEach(b => { if (!seen.current.has(place + b.id)) { seen.current.add(place + b.id); ping(b.id, 'view'); } });
  });

  useEffect(() => {
    const p = here.find(x => x.kind === 'popup' && !hidden.includes(x.id));
    if (!p) return;
    const t = setTimeout(() => {
      if (document.querySelector('.push-modal')) return; // the notifications pop-up is open; try on the next page
      try { if (localStorage.getItem('promo-' + p.id) === today()) return; localStorage.setItem('promo-' + p.id, today()); } catch { /* storage off */ }
      setPopup(p); ping(p.id, 'view');
    }, 3500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, hidden.join()]);

  const close = (p: Promo) => {
    ping(p.id, 'close');
    try { localStorage.setItem('promo-' + p.id, today()); } catch { /* storage off */ }
    setHidden(h => [...h, p.id]);
    if (popup?.id === p.id) setPopup(null);
  };

  return (
    <>
      {banners.map(b => (
        <div key={b.id} className="promo-banner" role="region" aria-label={b.title}>
          <div className="promo-banner__text"><b>{b.title}</b>{b.body && <span>{b.body}</span>}</div>
          <a className="btn white sm" href={b.url} onClick={() => ping(b.id, 'click')}>{b.cta}</a>
          <button type="button" className="promo-x" aria-label="Close" onClick={() => close(b)}>×</button>
        </div>
      ))}
      {popup && (
        <div className="promo-pop" role="dialog" aria-modal="true" aria-labelledby={'pp-' + popup.id} onClick={e => e.target === e.currentTarget && close(popup)}>
          <div className="promo-pop__card">
            <button type="button" className="promo-x" aria-label="Close" onClick={() => close(popup)}>×</button>
            <h2 id={'pp-' + popup.id}>{popup.title}</h2>
            {popup.body && <p>{popup.body}</p>}
            <div className="row" style={{ gap: 8 }}>
              <a className="btn" href={popup.url} onClick={() => ping(popup.id, 'click')}>{popup.cta}</a>
              <button type="button" className="btn ghost" onClick={() => close(popup)}>Maybe later</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
