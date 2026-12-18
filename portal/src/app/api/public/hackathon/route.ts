import { hkColleges, hkRegister, hkSettings } from '@/lib/server/hackathon';

/**
 * MBA-CET Hackathon, for the website (server to server, like /api/public/lead).
 * GET: partner colleges and the level open for sign-ups. POST: a registration.
 * If LEAD_KEY is set in Vercel, the website must send it.
 */
const allowed = (req: Request) => { const key = process.env.LEAD_KEY; return !key || req.headers.get('x-lead-key') === key; };

export async function GET() {
  const [colleges, { level }] = await Promise.all([hkColleges(), hkSettings()]);
  return Response.json({ ok: true, level, colleges }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!allowed(req)) return Response.json({ ok: false, error: 'Not allowed' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const r = await hkRegister(body);
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
