import QRCode from 'qrcode';
import { currentUser, canAccess } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { hkCode, hkLink } from '@/lib/server/hackathon';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Splits a long college name over at most three lines for the poster. */
function lines(text: string, max = 34) {
  const out: string[] = [];
  for (const w of text.split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && (last + ' ' + w).length <= max) out[out.length - 1] = last + ' ' + w; else out.push(w);
  }
  if (out.length > 2) out.splice(1, out.length, out.slice(1).join(' ').slice(0, max - 1) + '…');
  return out;
}

/**
 * A college's QR: ?f=png (1200px, for WhatsApp), ?f=svg (sharp at any print size) or ?f=poster
 * (an A4 poster with the QR, college name and code, ready to print or forward).
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const u = await currentUser();
  if (!u || !canAccess(u.role, 'hackathon')) return new Response('Not allowed', { status: 403 });
  const code = hkCode(decodeURIComponent((await params).code));
  const [c] = await sql`select code, name, city, round_at from hk_colleges where code = ${code}`;
  if (!c) return new Response('No such college', { status: 404 });
  const f = new URL(req.url).searchParams.get('f') ?? 'png';
  const link = hkLink(c.code);
  const file = `${c.code}-${f === 'poster' ? 'poster' : 'qr'}`;
  const dl = (ext: string) => ({ 'content-disposition': `attachment; filename="${file}.${ext}"`, 'cache-control': 'no-store' });

  if (f === 'png') {
    const png = await QRCode.toBuffer(link, { width: 1200, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0E1230', light: '#FFFFFF' } });
    return new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png', ...dl('png') } });
  }
  const qr = await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0E1230', light: '#FFFFFF00' } });
  if (f === 'svg') return new Response(qr, { headers: { 'content-type': 'image/svg+xml', ...dl('svg') } });

  // A4 poster (210×297 → 1240×1754 units).
  const inner = qr.replace(/^[\s\S]*?<svg[^>]*viewBox="([^"]+)"[^>]*>/, (_m, vb) => `<svg x="345" y="930" width="550" height="550" viewBox="${vb}">`);
  const name = lines(c.name);
  const date = c.round_at ? new Date(c.round_at).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }) : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 1754" width="1240" height="1754" font-family="Manrope, 'Segoe UI', Arial, sans-serif">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#15296A"/><stop offset="1" stop-color="#2C3FA8"/></linearGradient></defs>
  <rect width="1240" height="1754" fill="#F5F3EE"/>
  <rect width="1240" height="820" fill="url(#bg)"/>
  <circle cx="1120" cy="120" r="260" fill="#6D8CFF" opacity=".18"/><circle cx="60" cy="700" r="120" fill="#FFC44D" opacity=".12"/>
  <text x="90" y="140" fill="#FFC44D" font-size="34" font-weight="800" letter-spacing="6">DE EDUCARE PRESENTS</text>
  <text x="90" y="270" fill="#fff" font-size="104" font-weight="800">MBA-CET</text>
  <text x="90" y="385" fill="#fff" font-size="104" font-weight="800">Hackathon 2027</text>
  <text x="90" y="470" fill="#E3E8F7" font-size="40" font-weight="600">Free · 3 levels · 4 full CET-pattern mocks</text>
  <text x="90" y="530" fill="#E3E8F7" font-size="40" font-weight="600">150 questions · 120 minutes · online</text>
  <rect x="90" y="600" rx="20" width="1060" height="150" fill="#fff" opacity=".1"/>
  <text x="130" y="665" fill="#FFC44D" font-size="34" font-weight="800">Topper: free CET mentorship</text>
  <text x="130" y="720" fill="#fff" font-size="32" font-weight="600">All: free test series &amp; study material · Scholarships*</text>
  <rect x="300" y="885" rx="36" width="640" height="640" fill="#fff" stroke="#E2DED3" stroke-width="4"/>
  ${inner}
  <text x="620" y="868" text-anchor="middle" fill="#0E1230" font-size="40" font-weight="800">Scan to register free</text>
  ${name.map((l, i) => `<text x="620" y="${1585 + i * 52}" text-anchor="middle" fill="#1F3A8A" font-size="44" font-weight="800">${esc(l)}</text>`).join('')}
  <text x="620" y="${1585 + name.length * 52 + 6}" text-anchor="middle" fill="#4A4F68" font-size="30" font-weight="600">College code ${esc(c.code)}${date ? ' · College round ' + esc(date) : ''}</text>
  <text x="620" y="1730" text-anchor="middle" fill="#6A6F86" font-size="24">deeducare.com/mba-cet-hackathon · 8830165057 · 8010908984 · *Limited seats, terms apply</text>
</svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', ...dl('svg') } });
}
