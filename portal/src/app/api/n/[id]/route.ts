import { sql } from '@/lib/server/db';

/** A tapped notification: counts the open, then goes to the notification's link. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [n] = /^[0-9a-f-]{36}$/i.test(id) ? await sql`update notifications set clicks = clicks + 1 where id = ${id} returning url` : [];
  const to = typeof n?.url === 'string' && n.url.startsWith('/') && !n.url.startsWith('//') ? n.url : '/';
  return Response.redirect(new URL(to, req.url), 302);
}
