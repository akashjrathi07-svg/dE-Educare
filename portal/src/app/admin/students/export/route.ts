import { currentUser, canAccess } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { PERSON_HEAD, personCells, personSql, readSegment, segmentSql, sheetResponse } from '@/lib/server/sheet';

/** Students as a sheet, filtered like the page (exam, batch, plan segment). Same person columns as the Payments sheet. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !canAccess(u.role, 'students') || u.role === 'faculty') return new Response('Not allowed', { status: 403 });
  const p = new URL(req.url).searchParams;
  const exam = p.get('exam'), batch = p.get('batch');
  const seg = readSegment(p.get('seg') ?? (p.get('free') ? 'free' : ''));
  const rows = await sql`select ${personSql()},
      (select b.name from batch_members m join batches b on b.id = m.batch_id where m.user_id = u.id limit 1) as batch,
      (select string_agg(distinct coalesce(c.name, o.course_name), ', ') from orders o left join courses c on c.id = o.course_id
        where o.user_id = u.id and o.status in ('created', 'failed')
          and not exists (select 1 from entitlements e where e.user_id = u.id and e.course_id = o.course_id and (e.ends_at is null or e.ends_at > now()))) as left_checkout,
      u.guru_credits
    from users u where u.role = 'student' and u.phone not like 'deleted:%'
    ${exam ? sql`and u.target_exam = ${exam}` : sql``}
    ${batch && /^[0-9a-f-]{36}$/i.test(batch) ? sql`and exists (select 1 from batch_members m where m.user_id = u.id and m.batch_id = ${batch})` : sql``}
    ${segmentSql(seg)}
    order by u.created_at desc`;
  const head = [...PERSON_HEAD, 'Batch', 'Left checkout for', 'Guru coins'];
  const name = 'students' + (seg ? '-' + seg.replace('exam:', '').toLowerCase() : '') + (exam ? '-' + exam.toLowerCase() : '');
  return sheetResponse(name, head, rows.map(r => [...personCells(r), r.batch, r.left_checkout, r.guru_credits]));
}
