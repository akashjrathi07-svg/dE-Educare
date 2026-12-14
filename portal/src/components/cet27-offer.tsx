'use client';
import localFont from 'next/font/local';
import { useEffect, useRef, useState } from 'react';
import { CET27, cet27Live } from '@/lib/offers';
import { track } from '@/lib/analytics';

// Anton (headline font of the offer artwork), bundled with the portal.
const anton = localFont({ src: '../fonts/anton-latin-400.woff2', variable: '--font-anton', display: 'swap' });

const DAY = 864e5;
const DELAY_MS = 6000;
const STRIP_KEY = 'de27_strip';
const POP_KEY = 'de27_pop';
const get = (k: string) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const set = (k: string) => { try { localStorage.setItem(k, String(Date.now())); } catch { /* storage off */ } };
const clicked = (where: string) => track('OfferClick', { offer: CET27.code, place: where });

/** Thin green bar at the top of every page. Closing it hides it for a day. */
export function Cet27Strip() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(cet27Live() && Date.now() - get(STRIP_KEY) > DAY); }, []);
  if (!show) return null;
  return (
    <div className="de27-strip" role="region" aria-label="CET27 offer">
      <span className="de27-tag">MBA CET 2027</span>
      <span>CET Test Series at <b>{CET27.price}</b> <s>{CET27.was}</s> with code <b>{CET27.code}</b><span className="de27-end"> · ends 31 Dec</span></span>
      <a className="de27-go" href={CET27.href} onClick={() => clicked('strip')}>Buy now →</a>
      <button type="button" aria-label="Close offer bar" onClick={() => { set(STRIP_KEY); setShow(false); }}>×</button>
    </div>
  );
}

/** Offer pop-up: opens 6 s after the page loads, or when the mouse leaves the page on desktop. Once a day. */
export function Cet27Popup() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (!cet27Live()) return;
    const tryOpen = () => {
      if (shown.current || Date.now() - get(POP_KEY) < DAY) return;
      // Another pop-up (notifications, Admin banners & pop-ups) is open: wait for the next chance.
      if (document.querySelector('.push-modal, .promo-pop')) return;
      shown.current = true; set(POP_KEY); setOpen(true);
    };
    const t = setTimeout(tryOpen, DELAY_MS);
    const out = (e: MouseEvent) => { if (!e.relatedTarget && e.clientY < 10) tryOpen(); };
    document.addEventListener('mouseout', out);
    return () => { clearTimeout(t); document.removeEventListener('mouseout', out); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  if (!open) return null;
  const close = () => setOpen(false);
  const copy = () => {
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(CET27.code).then(done, done); else done();
  };
  return (
    <div className={'de27-ov ' + anton.variable} role="dialog" aria-modal="true" aria-labelledby="de27-h" onClick={e => e.target === e.currentTarget && close()}>
      <div className="de27-pop">
        <button className="de27-x" type="button" aria-label="Close" onClick={close}>×</button>
        <span className="de27-tagp">Year-end offer · MBA CET 2027</span>
        <h2 className="de27-h" id="de27-h">Your CET mocks,<br /><span>{CET27.off} off</span></h2>
        <ul className="de27-list">
          <li><i>30</i>Full-length mocks</li>
          <li><i>40</i>Sectionals, 10 per section</li>
          <li><i>3</i>Topic tests for every topic</li>
          <li><i>AI</i>Analysis + Guru, your AI mentor</li>
        </ul>
        <div className="de27-card">
          <div className="de27-price"><s>{CET27.was}</s><strong>{CET27.price}</strong></div>
          <div className="de27-code"><span>{CET27.code}</span><button type="button" onClick={copy}>{copied ? 'Copied ✓' : 'Copy code'}</button></div>
          <a className="de27-buy" href={CET27.href} onClick={() => clicked('popup')}>Buy CET Test Series →</a>
          <div className="de27-ends">Offer ends 31 Dec 2026</div>
        </div>
        <button className="de27-no" type="button" onClick={close}>No thanks</button>
      </div>
    </div>
  );
}

/** The offer artwork as a clickable banner: wide on desktop, square on phones. */
export function Cet27Banner() {
  if (!cet27Live()) return null;
  return (
    <a className="de27-banner" href={CET27.href} onClick={() => clicked('banner')} aria-label={`CET Test Series at ${CET27.price} with code ${CET27.code}. Buy now`}>
      <picture>
        <source media="(max-width: 640px)" srcSet="/img/offers/cet27_banner_mobile_1080x1080.webp" width={1080} height={1080} />
        <img src="/img/offers/cet27_banner_desktop_1920x600.webp" width={1920} height={600} alt={`CET Test Series, ${CET27.off} off: ${CET27.price} with code ${CET27.code}. Offer ends 31 Dec 2026.`} />
      </picture>
    </a>
  );
}
