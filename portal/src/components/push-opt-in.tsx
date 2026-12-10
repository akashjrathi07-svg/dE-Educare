'use client';
import { useEffect, useState } from 'react';

const SNOOZE = 'de-push-snooze';
const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};
const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function subscribe() {
  const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
  await navigator.serviceWorker.ready;
  const { publicKey } = await fetch('/api/push').then(r => r.json());
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) }));
  const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
  return res.ok;
}

/**
 * Asks the student to turn on notifications (daily-test reminder, new mocks and offers). Shown only where the
 * browser supports push and the student has not decided yet; "Not now" hides it for a week.
 */
export function PushOptIn() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!supported()) return;
    if (Notification.permission === 'granted') { subscribe().catch(() => {}); return; } // keep this device linked to this account
    if (Notification.permission === 'denied') return;
    try { if (Number(localStorage.getItem(SNOOZE) ?? 0) > Date.now()) return; } catch { /* storage off */ }
    setShow(true);
  }, []);
  if (!show) return null;
  const turnOn = async () => {
    setBusy(true);
    try {
      const p = await Notification.requestPermission();
      if (p === 'granted' && (await subscribe())) { setMsg('Done. You’ll get a reminder when each day’s test is live.'); setTimeout(() => setShow(false), 2500); }
      else { setMsg('Notifications are blocked. You can allow them later from your browser or phone settings.'); setTimeout(() => setShow(false), 3500); }
    } catch { setMsg('Couldn’t turn them on here. Please try again later.'); }
    setBusy(false);
  };
  const later = () => { try { localStorage.setItem(SNOOZE, String(Date.now() + 7 * 86400_000)); } catch { /* storage off */ } setShow(false); };
  return (
    <div className="push-card" role="region" aria-label="Notifications">
      <span className="push-card__icon" aria-hidden="true">🔔</span>
      <div className="push-card__text">
        <b>Never miss your daily test</b>
        <span>{msg || 'Get a reminder when today’s free test is live, plus news about new mocks and offers.'}</span>
      </div>
      {!msg && (
        <div className="push-card__actions">
          <button type="button" className="btn sm" disabled={busy} onClick={turnOn}>{busy ? 'Turning on…' : 'Turn on'}</button>
          <button type="button" className="btn ghost sm" onClick={later}>Not now</button>
        </div>
      )}
    </div>
  );
}
