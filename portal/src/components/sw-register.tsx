'use client';
import { useEffect } from 'react';

/** Registers the service worker that makes the portal installable and shows an offline page. */
export function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      // update(): fetch the latest sw.js now, so every device runs the version that shows notifications.
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
    }
  }, []);
  return null;
}
