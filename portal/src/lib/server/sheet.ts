import 'server-only';
import { sql } from './db';

/**
 * One layout for every student sheet staff download (Students and Payments), so the files line up.
 * The person columns come first, in this order; a page may add its own columns after them.
 */
export const PERSON_HEAD = ['Name', 'Mobile', 'Email', 'Preparing for', 'City', 'Plans now', 'Expired plans', 'Tests taken', 'Avg percentile', 'Joined', 'Last active', 'DE ID'];

/** The columns PERSON_HEAD needs, as person_* fields. Use with `users u`. */
export const personSql = () => sql`
  u.name as person_name, u.phone as person_phone, u.email as person_email, u.target_exam as person_exam, u.city as person_city,
  u.de_id as person_de_id, u.created_at as person_joined, u.last_active_at as person_last_active,
  (select string_agg(distinct c.name, ', ') from entitlements e join courses c on c.id = e.course_id where e.user_id = u.id and (e.ends_at is null or e.ends_at > now())) as person_plans,
  (select string_agg(distinct c.name, ', ') from entitlements e join courses c on c.id = e.course_id where e.user_id = u.id and e.ends_at <= now()
     and not exists (select 1 from entitlements e2 where e2.user_id = u.id and e2.course_id = e.course_id and (e2.ends_at is null or e2.ends_at > now()))) as person_expired,
  (select count(*)::int from attempts a where a.user_id = u.id and a.status = 'submitted') as person_tests,
  (select round(avg(percentile), 1) from attempts a where a.user_id = u.id and a.status = 'submitted') as person_pct`;

export const ist = (d: Date | string | null) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';

/** A row's person cells, in PERSON_HEAD order. */
export const personCells = (r: Record<string, unknown>) => [
  r.person_name ?? '', String(r.person_phone ?? '').replace(/^\+91/, ''), r.person_email, r.person_exam, r.person_city,
  r.person_plans ?? 'Free only', r.person_expired, r.person_tests, r.person_pct, ist(r.person_joined as Date), ist(r.person_last_active as Date), r.person_de_id,
];

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Quote everything; neutralise spreadsheet formulas.
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
};

/** A CSV download that opens straight in Excel (UTF-8 with BOM). */
export function sheetResponse(name: string, head: string[], rows: unknown[][]) {
  const body = [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
  return new Response('\ufeff' + body, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'no-store' },
  });
}

/** Plan segments for the Students page: everyone, free only, any paid plan, or a paid plan for one exam. */
export type Segment = '' | 'free' | 'paid' | `exam:${string}`;
export const readSegment = (s: string | undefined | null): Segment =>
  s === 'free' || s === 'paid' ? s : s && /^exam:[A-Z0-9-]{2,20}$/.test(s) ? s as Segment : '';

const active = sql`(e.ends_at is null or e.ends_at > now())`;
export const segmentSql = (seg: Segment) =>
  seg === 'free' ? sql`and not exists (select 1 from entitlements e where e.user_id = u.id and ${active})`
  : seg === 'paid' ? sql`and exists (select 1 from entitlements e where e.user_id = u.id and ${active})`
  // A combo course has no single exam: it counts for each exam its name mentions ("CAT + CET Combo" → CAT and MBA-CET).
  : seg.startsWith('exam:') ? sql`and exists (select 1 from entitlements e join courses c on c.id = e.course_id left join exams x on x.id = c.exam_id
      where e.user_id = u.id and ${active}
        and (x.code = ${seg.slice(5)} or (c.exam_id is null and c.name ~* ('\\m' || ${seg.slice(5).replace(/^MBA-/, '')} || '\\M'))))`
  : sql``;
