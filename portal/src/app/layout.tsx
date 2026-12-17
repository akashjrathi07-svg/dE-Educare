import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Manrope } from 'next/font/google';
import './globals.css';
import { currentUser } from '@/lib/server/auth';
import { SwRegister } from '@/components/sw-register';
import { Analytics } from '@/components/analytics';

// Meta Pixel for ads tracking; META_PIXEL_ID in Vercel overrides it, "off" turns it off.
const PIXEL_ID = (process.env.META_PIXEL_ID ?? '974008692441555').replace(/\D/g, '');
// Google Analytics 4: the Portal stream of the DE Educare property (the website is its other stream, via Site Kit).
// GA_ID (comma-separated) overrides it, "off" turns GA off.
const GA_ID = (process.env.GA_ID ?? 'G-RK7RVSRT0J').split(',').map(s => s.trim()).filter(s => /^G-[A-Z0-9]+$/.test(s)).join(',');
// Google Tag Manager container (for any other tags); GTM_ID overrides it, "off" turns it off.
const GTM_ID = /^GTM-[A-Z0-9]+$/.test(process.env.GTM_ID ?? 'GTM-524P94NN') ? (process.env.GTM_ID ?? 'GTM-524P94NN') : '';

// Fonts are bundled with the portal (no request to Google at page load), with system fonts shown until they arrive.
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-plex', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'DE Educare', template: '%s · DE Educare' },
  description: 'Mock tests with detailed analysis for CAT, MBA-CET and OMETs.',
  robots: { index: false },
  applicationName: 'DE Educare',
  appleWebApp: { capable: true, title: 'DE Educare', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: '#1F3A8A' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser().catch(() => null);
  // Staff visits (admin, faculty…) are not tracked.
  const tracked = !user || user.role === 'student';
  const pixel = tracked ? PIXEL_ID : '';
  const ga = tracked ? GA_ID : '';
  const gtm = tracked ? GTM_ID : '';
  const gaIds = ga ? ga.split(',') : [];
  // Google Analytics is written into the page's <head> by the server (not added later by the browser), because
  // Search Console's "Google Analytics" ownership check only accepts the gtag snippet in the <head> of the home page.
  const gaConfig = user?.id ? `,{user_id:${JSON.stringify(user.id).replace(/</g, "\\u003c")}}` : '';
  const gaInline = gaIds.length
    ? `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${gaIds.map(id => `gtag('config','${id}'${gaConfig});`).join('')}`
    : '';
  return (
    <html lang="en" data-theme={user?.theme ?? 'light'} className={`${manrope.variable} ${plexMono.variable}`}>
      <head>
        {gaIds.length > 0 && <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaIds[0]}`} />}
        {gaInline && <script id="ga-init" dangerouslySetInnerHTML={{ __html: gaInline }} />}
      </head>
      <body>
        {gtm && <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${gtm}`} height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} /></noscript>}
        {(pixel || ga || gtm) && <Analytics pixelId={pixel} gaId={ga} gtmId={gtm} userId={user?.id ?? ''} />}
        {children}<SwRegister />
      </body>
    </html>
  );
}
