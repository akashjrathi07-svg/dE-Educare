import { sql } from '@/lib/server/db';

/** Counts a banner or pop-up being shown, tapped or closed. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = new URL(req.url).searchParams.get('e');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 204 });
  if (e === 'view') await sql`update promos set views = views + 1 where id = ${id}`;
  else if (e === 'click') await sql`update promos set clicks = clicks + 1 where id = ${id}`;
  else if (e === 'close') await sql`update promos set closes = closes + 1 where id = ${id}`;
  return new Response(null, { status: 204 });
}
