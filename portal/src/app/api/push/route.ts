import { currentUser } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { vapidKeys } from '@/lib/server/push';

/** The public key the browser needs to subscribe. */
export async function GET() {
  const { publicKey } = await vapidKeys();
  return Response.json({ publicKey });
}

/** Saves this device's push subscription for the signed-in student. */
export async function POST(req: Request) {
  const u = await currentUser().catch(() => null);
  if (!u) return Response.json({ ok: false }, { status: 401 });
  const s = (await req.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!s?.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth || s.endpoint.length > 1000) {
    return Response.json({ ok: false }, { status: 400 });
  }
  await sql`insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    values (${u.id}, ${s.endpoint}, ${s.keys.p256dh}, ${s.keys.auth}, ${(req.headers.get('user-agent') ?? '').slice(0, 300)})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, fails = 0`;
  return Response.json({ ok: true });
}

/** Turns notifications off for this device. */
export async function DELETE(req: Request) {
  const u = await currentUser().catch(() => null);
  const { endpoint } = ((await req.json().catch(() => ({}))) ?? {}) as { endpoint?: string };
  if (u && endpoint) await sql`delete from push_subscriptions where endpoint = ${endpoint} and user_id = ${u.id}`;
  return Response.json({ ok: true });
}
