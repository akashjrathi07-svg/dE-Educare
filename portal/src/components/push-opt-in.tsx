'use client';
import { useEffect, useState } from 'react';

const SNOOZE = 'de-push-snooze';

const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

export type PushState = 'loading' | 'on' | 'off' | 'denied' | 'ios-install' | 'unsupported';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

async function registration() {
  const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }));
  // An older copy of sw.js (from before notifications) can't show pushes: make sure this device has the latest.
  await reg.update().catch(() => {});
  await navigator.serviceWorker.ready;
  return reg;
}

/** Shows a notification from this device itself (no server). If it doesn't appear, the device's settings are blocking it. */
export async function showSample() {
  if (Notification.permission !== 'granted') return 'Turn notifications on first.';
  const reg = await registration();
  await reg.showNotification('DE Educare · sample', { body: 'If you can see this, notifications work on this device.', icon: '/icons/icon-192.png', tag: 'sample' });
  return '';
}

/** Where this device stands: on, off (can be turned on), blocked, or not possible here. */
export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIOS() && !standalone() ? 'ios-install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return sub ? 'on' : 'off';
}

/** Asks permission if needed, subscribes this device and links it to the signed-in account. Returns an error text or ''. */
export async function turnOnPush(): Promise<string> {
  try {
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p !== 'granted') return 'Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.';
    const reg = await registration();
    const { publicKey } = await fetch('/api/push').then(r => r.json());
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
    const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
    if (res.status === 401) return 'Please sign in again, then try once more.';
    if (!res.ok) return 'The portal could not save this device. Please try again.';
    return '';
  } catch (e) {
    return 'This browser could not turn on notifications (' + ((e as Error)?.message || 'unknown error') + '). Try Chrome, or the DE Educare app.';
  }
}

export async function turnOffPush() {
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => false);
  }
}

const NOTE: Record<Exclude<PushState, 'loading' | 'on' | 'off'>, string> = {
  denied: 'Notifications are blocked for this site on this device. Allow them in your browser or phone settings (site settings → Notifications), then reload.',
  'ios-install': 'On iPhone: open this site in Safari, tap Share → Add to Home Screen, open DE Educare from the home screen, then turn notifications on here.',
  unsupported: 'This browser can’t receive notifications. Use Chrome, or the DE Educare Android app.',
};

/**
 * Dashboard card asking the student to turn on notifications. Shown when this device can get them and
 * hasn't yet; "Not now" hides it for a week. A device that already allowed them is quietly re-linked
 * to the signed-in account.
 */
export function PushOptIn() {
  const [state, setState] = useState<PushState>('loading');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    pushState().then(s => {
      if (s === 'on') { turnOnPush().catch(() => {}); return setState('on'); }
      try { if (Number(localStorage.getItem(SNOOZE) ?? 0) > Date.now()) return setState('on'); } catch { /* storage off */ }
      setState(s);
    }).catch(() => setState('unsupported'));
  }, []);
  if (state === 'loading' || state === 'on' || state === 'unsupported') return null;
  const turnOn = async () => {
    setBusy(true);
    const err = await turnOnPush();
    setBusy(false);
    if (err) return setMsg(err);
    setMsg('Done. You’ll get a reminder when each day’s test is live.');
    setTimeout(() => setState('on'), 2500);
  };
  const later = () => { try { localStorage.setItem(SNOOZE, String(Date.now() + 7 * 86400_000)); } catch { /* storage off */ } setState('on'); };
  return (
    <div className="push-card" role="region" aria-label="Notifications">
      <span className="push-card__icon" aria-hidden="true">🔔</span>
      <div className="push-card__text">
        <b>Never miss your daily test</b>
        <span>{msg || (state === 'off' ? 'Get a reminder when today’s free test is live, plus news about new mocks and offers.' : NOTE[state])}</span>
      </div>
      <div className="push-card__actions">
        {state === 'off' && !msg.startsWith('Done') && <button type="button" className="btn sm" disabled={busy} onClick={turnOn}>{busy ? 'Turning on…' : msg ? 'Try again' : 'Turn on'}</button>}
        <button type="button" className="btn ghost sm" onClick={later}>{state === 'off' ? 'Not now' : 'OK'}</button>
      </div>
    </div>
  );
}

/** "Notifications on this device" switch, for the profile page and Admin → Notifications. Always visible, with the reason when it can't work. */
export function PushSwitch({ admin }: { admin?: boolean }) {
  const [state, setState] = useState<PushState>('loading');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const refresh = () => pushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { refresh(); }, []);
  const on = async () => { setBusy(true); const err = await turnOnPush(); setBusy(false); setMsg(err || (admin ? 'This device is on. Use “Send a test to me” below.' : 'On. You’ll get the daily test reminder here.')); refresh(); };
  const off = async () => { setBusy(true); await turnOffPush(); setBusy(false); setMsg('Turned off on this device.'); refresh(); };
  return (
    <div className="card pad stack" style={{ '--gap': '8px' } as React.CSSProperties}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 10 }}>
        <div className="stack" style={{ '--gap': '2px', flex: '1 1 240px' } as React.CSSProperties}>
          <b style={{ fontSize: 16 }}>Notifications on this device</b>
          <span className="muted" style={{ fontSize: 13 }}>
            {state === 'loading' ? 'Checking…' : state === 'on' ? '✅ On: this device gets DE Educare notifications.' : state === 'off' ? 'Off on this device.' : NOTE[state]}
          </span>
        </div>
        {state === 'off' && <button type="button" className="btn sm" disabled={busy} onClick={on}>{busy ? 'Turning on…' : 'Turn on'}</button>}
        {state === 'on' && (
          <span className="row" style={{ gap: 6 }}>
            <button type="button" className="btn sm" disabled={busy} onClick={async () => setMsg((await showSample()) || 'Sample sent from this device. Didn’t see it? See the checklist below.')}>Show a sample here</button>
            <button type="button" className="btn ghost sm" disabled={busy} onClick={off}>Turn off</button>
          </span>
        )}
      </div>
      {msg && <span className="note" style={{ margin: 0 }}>{msg}</span>}
      {admin && state === 'on' && (
        <details>
          <summary className="note" style={{ cursor: 'pointer', margin: 0 }}>Not seeing notifications? Checklist</summary>
          <ul className="note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            <li><b>Windows:</b> Settings → System → Notifications → turn on for <b>Google Chrome</b>, and turn off <b>Do not disturb / Focus</b>. Chrome must be running (it can be minimised).</li>
            <li><b>Chrome:</b> click the icon left of the address bar → Site settings → Notifications → <b>Allow</b>.</li>
            <li><b>Android:</b> Settings → Apps → Chrome (or DE Educare) → Notifications → <b>On</b>; also check battery saver isn’t blocking Chrome.</li>
            <li>“Show a sample here” appears but “Send a test to me” doesn’t: wait a minute and try again, or turn off and on once.</li>
          </ul>
        </details>
      )}
    </div>
  );
}

const PROMPT_SNOOZE = 'de-push-prompt';

/**
 * Pop-up asking a student to turn on notifications, on any portal page, a few seconds after it loads.
 * Shown only on devices that can get them and haven't; "Not now" asks again after 3 days.
 */
export function PushPrompt() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    pushState().then(s => {
      if (s === 'on') { turnOnPush().catch(() => {}); return; } // keep this device linked to whoever is signed in
      if (s !== 'off') return;
      try { if (Number(localStorage.getItem(PROMPT_SNOOZE) ?? 0) > Date.now()) return; } catch { /* storage off */ }
      t = setTimeout(() => setOpen(true), 2500);
    }).catch(() => {});
    return () => clearTimeout(t);
  }, []);
  if (!open) return null;
  const later = () => { try { localStorage.setItem(PROMPT_SNOOZE, String(Date.now() + 3 * 86400_000)); } catch { /* storage off */ } setOpen(false); };
  const turnOn = async () => {
    setBusy(true);
    const err = await turnOnPush();
    setBusy(false);
    if (err) { setMsg(err); try { localStorage.setItem(PROMPT_SNOOZE, String(Date.now() + 3 * 86400_000)); } catch { /* storage off */ } return; }
    setMsg('done');
    setTimeout(() => setOpen(false), 1800);
  };
  return (
    <div className="promo-pop push-modal" role="dialog" aria-modal="true" aria-labelledby="push-modal-h" onClick={e => e.target === e.currentTarget && later()}>
      <div className="promo-pop__card">
        <button type="button" className="promo-x" aria-label="Close" onClick={later}>×</button>
        <span style={{ fontSize: 34 }} aria-hidden="true">🔔</span>
        <h2 id="push-modal-h">{msg === 'done' ? 'Reminders are on' : 'Never miss your daily test'}</h2>
        <p>{msg === 'done' ? 'You’ll get a reminder when each day’s free test is live.' : msg || 'Turn on notifications to get a reminder when today’s free test is live, and news about new mocks and offers. No spam.'}</p>
        {msg !== 'done' && (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={turnOn}>{busy ? 'Turning on…' : msg ? 'Try again' : 'Turn on reminders'}</button>
            <button type="button" className="btn ghost" onClick={later}>Not now</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Sign-up step: asks once, then continues to `next`. Skips itself where notifications can't work or are already on. */
export function PushStep({ next }: { next: string }) {
  const [state, setState] = useState<PushState>('loading');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const go = () => window.location.replace(next);
  useEffect(() => {
    pushState().then(s => { if (s === 'on' || s === 'unsupported' || s === 'denied') go(); else setState(s); }).catch(go);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (state === 'loading') return <p className="sub">One moment…</p>;
  const turnOn = async () => {
    setBusy(true);
    const err = await turnOnPush();
    setBusy(false);
    if (err) return setMsg(err);
    setMsg('done');
    setTimeout(go, 1200);
  };
  return (
    <div className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <span style={{ fontSize: 40 }} aria-hidden="true">🔔</span>
      <h1 className="h1">{msg === 'done' ? 'Reminders are on' : 'Get your daily test reminder'}</h1>
      <span className="sub">{msg === 'done' ? 'Taking you to your dashboard…' : state === 'ios-install' ? NOTE['ios-install'] : msg || 'We’ll remind you each morning when the free daily test is live, and tell you about new mocks. You can turn it off any time in Profile.'}</span>
      {msg !== 'done' && (
        <>
          {state === 'off' && <button type="button" className="btn lg block" disabled={busy} onClick={turnOn}>{busy ? 'Turning on…' : msg ? 'Try again' : 'Turn on reminders'}</button>}
          <button type="button" className="btn ghost block" onClick={go}>{state === 'off' ? 'Skip for now' : 'Continue'}</button>
        </>
      )}
    </div>
  );
}
