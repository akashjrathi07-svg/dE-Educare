import 'server-only';
import { sql } from './db';

/**
 * Free tests, in two kinds:
 *  - Free Tests: uploaded by the team, named "{EXAM} Free Test 01, 02 …", in the exam's Free Tests folder.
 *  - Quick Practice: 5-question tests the portal makes by itself on days nothing was uploaded (blueprint.auto).
 */
export const FREE_EXAMS = [
  { code: 'MBA-CET', label: 'MBA-CET', free: 'cet-daily', quick: 'cet-quick', slug: 'cet' },
  { code: 'SNAP', label: 'SNAP', free: 'snap-daily', quick: 'snap-quick', slug: 'snap' },
  { code: 'CAT', label: 'CAT', free: 'cat-daily', quick: 'cat-quick', slug: 'cat' },
] as const;

export const freeFolder = (code: string) => FREE_EXAMS.find(e => e.code === code)?.free ?? null;
export const quickFolder = (code: string) => FREE_EXAMS.find(e => e.code === code)?.quick ?? null;

/** Opened, live free tests uploaded by the team (not the automatic ones). */
export const uploadedFree = () => sql`t.status = 'live' and (t.live_from is null or t.live_from <= now()) and t.is_free
  and coalesce(t.blueprint->>'auto', '') <> 'true' and exists (select 1 from test_questions tq where tq.test_id = t.id)`;

/** Whether the portal may still make Quick Practice tests for this exam (not after the exam date). */
export async function quickAllowed(code: string) {
  const [e] = await sql`select exam_date from exams where code = ${code} and status = 'live'`;
  if (!e) return false;
  return !e.exam_date || new Date(e.exam_date).getTime() + 86400_000 > Date.now();
}

/**
 * The free test to send this student to next for an exam: the newest opened one they haven't finished
 * (today's upload first), else the newest one. Only team uploads; null if there are none.
 */
export async function nextFreeTest(code: string, userId: string | null) {
  const node = freeFolder(code);
  if (!node) return null;
  const [t] = await sql`
    select t.id, t.slug, t.name from tests t join exams x on x.id = t.exam_id
    where x.code = ${code} and t.node_id = ${node} and ${uploadedFree()}
    order by ${userId ? sql`exists (select 1 from attempts a where a.test_id = t.id and a.user_id = ${userId} and a.status = 'submitted'),` : sql``}
      coalesce(t.live_from, t.created_at) desc, t.name desc
    limit 1`;
  return t ?? null;
}

/** Per exam for the dashboard: how many free tests are open, how many this student has done, and the next one. */
export async function freeSummary(userId: string) {
  const rows = await sql`
    select x.code, count(*)::int as open,
      count(*) filter (where exists (select 1 from attempts a where a.test_id = t.id and a.user_id = ${userId} and a.status = 'submitted'))::int as done
    from tests t join exams x on x.id = t.exam_id
    where t.node_id = any(${FREE_EXAMS.map(e => e.free)}) and ${uploadedFree()}
    group by x.code`;
  const by = new Map(rows.map(r => [r.code, r]));
  const out = await Promise.all(FREE_EXAMS.map(async e => {
    const r = by.get(e.code);
    if (!r?.open) return null;
    const [next, quick] = await Promise.all([nextFreeTest(e.code, userId), quickAllowed(e.code)]);
    return { ...e, open: r.open as number, done: r.done as number, next, quick };
  }));
  return out.filter(Boolean) as NonNullable<(typeof out)[number]>[];
}
