'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type Promo = { id: string; kind: 'banner' | 'popup'; title: string; body: string; cta: string; url: string; places: string[]; image?: string };

/** Recommended image sizes (shown in Admin): banner 1200 × 300 (4:1), pop-up 1080 × 608 (16:9). */
export const PROMO_IMAGE = { banner: { w: 1200, h: 300, ratio: '4 / 1' }, popup: { w: 1080, h: 608, ratio: '16 / 9' } } as const;

/** One banner, as students see it (also used for the admin preview). */
export function BannerView({ p, onClick, onClose }: { p: Pick<Promo, 'title' | 'body' | 'cta' | 'url' | 'image'>; onClick?: () => void; onClose?: () => void }) {
  return (
    <div className={'promo-banner' + (p.image ? ' has-img' : '')} role="region" aria-label={p.title}>
      {p.image && <a href={p.url} onClick={onClick} className="promo-banner__img"><img src={p.image} alt={p.title} style={{ aspectRatio: PROMO_IMAGE.banner.ratio }} /></a>}
      <div className="promo-banner__row">
        <div className="promo-banner__text"><b>{p.title}</b>{p.body && <span>{p.body}</span>}</div>
        <a className="btn white sm" href={p.url} onClick={onClick}>{p.cta}</a>
      </div>
      {onClose && <button type="button" className="promo-x" aria-label="Close" onClick={onClose}>×</button>}
    </div>
  );
}

/** One pop-up card, as students see it (also used for the admin preview). */
export function PopupCard({ p, onClick, onClose }: { p: Pick<Promo, 'id' | 'title' | 'body' | 'cta' | 'url' | 'image'>; onClick?: () => void; onClose?: () => void }) {
  return (
    <div className={'promo-pop__card' + (p.image ? ' has-img' : '')}>
      {onClose && <button type="button" className="promo-x" aria-label="Close" onClick={onClose}>×</button>}
      {p.image && <a href={p.url} onClick={onClick}><img className="promo-pop__img" src={p.image} alt={p.title} style={{ aspectRatio: PROMO_IMAGE.popup.ratio }} /></a>}
      <h2 id={'pp-' + p.id}>{p.title}</h2>
      {p.body && <p>{p.body}</p>}
      <div className="row" style={{ gap: 8 }}>
        <a className="btn" href={p.url} onClick={onClick}>{p.cta}</a>
        {onClose && <button type="button" className="btn ghost" onClick={onClose}>Maybe later</button>}
      </div>
    </div>
  );
}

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
      {banners.map(b => <BannerView key={b.id} p={b} onClick={() => ping(b.id, 'click')} onClose={() => close(b)} />)}
      {popup && (
        <div className="promo-pop" role="dialog" aria-modal="true" aria-labelledby={'pp-' + popup.id} onClick={e => e.target === e.currentTarget && close(popup)}>
          <PopupCard p={popup} onClick={() => ping(popup.id, 'click')} onClose={() => close(popup)} />
        </div>
      )}
    </>
  );
}
