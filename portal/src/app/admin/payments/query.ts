import 'server-only';
import { sql } from '@/lib/server/db';
import { personSql } from '@/lib/server/sheet';

/** Segments of the Payments list. "unconf" is every checkout that was not confirmed, whether or not the student has the plan by now. */
export const TABS = [['stuck', 'Needs a look'], ['unconf', 'Not confirmed'], ['paid', 'Paid'], ['all', 'All']] as const;
export type Tab = (typeof TABS)[number][0];

export type Filters = { tab: Tab; q: string; plan: string; from: string; to: string; exclude: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

/** Reads the filters from the URL, dropping anything malformed. */
export function readFilters(sp: Record<string, string | undefined>): Filters {
  return {
    tab: (TABS.some(t => t[0] === sp.tab) ? sp.tab : 'stuck') as Tab,
    q: (sp.q ?? '').trim().slice(0, 80),
    plan: UUID.test(sp.plan ?? '') ? sp.plan! : '',
    from: DAY.test(sp.from ?? '') ? sp.from! : '',
    to: DAY.test(sp.to ?? '') ? sp.to! : '',
    exclude: (sp.exclude ?? '').trim().slice(0, 300),
  };
}

/** The filters as a query string, for links and the export. */
export function filterQuery(f: Partial<Filters>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  return p.toString();
}

const hasAccess = sql`exists (select 1 from entitlements e where e.user_id = o.user_id and e.course_id = o.course_id and (e.ends_at is null or e.ends_at > now()))`;
const unconfirmed = sql`o.status in ('created', 'failed') and o.gateway = 'razorpay'`;
export const tabSql = (tab: Tab) =>
  tab === 'stuck' ? sql`and ${unconfirmed} and not ${hasAccess}`
  : tab === 'unconf' ? sql`and ${unconfirmed}`
  : tab === 'paid' ? sql`and o.status = 'paid'`
  : sql``;

/** Everything but the tab: plan, dates (IST), search and names or numbers to leave out. */
export function filterSql(f: Filters) {
  const digits = f.q.replace(/\D/g, '');
  const skip = f.exclude.split(',').map(s => s.trim()).filter(s => s.length >= 2).slice(0, 20);
  return sql`
    ${f.from ? sql`and o.created_at >= (${f.from}::date)::timestamp at time zone 'Asia/Kolkata'` : sql`and o.created_at > now() - interval '120 days'`}
    ${f.to ? sql`and o.created_at < (${f.to}::date + 1)::timestamp at time zone 'Asia/Kolkata'` : sql``}
    ${f.plan ? sql`and o.course_id = ${f.plan}` : sql``}
    ${f.q ? sql`and (u.name ilike ${'%' + f.q + '%'} ${digits.length >= 4 ? sql`or u.phone like ${'%' + digits + '%'}` : sql``} or o.invoice_no ilike ${'%' + f.q + '%'})` : sql``}
    ${skip.reduce((acc, s) => { const d = s.replace(/\D/g, ''); return d.length >= 6 ? sql`${acc} and u.phone not like ${'%' + d + '%'}` : sql`${acc} and coalesce(u.name, '') not ilike ${'%' + s + '%'}`; }, sql``)}`;
}

/** The orders matching the filters, newest first. */
export function paymentRows(f: Filters, limit: number) {
  return sql`
    select o.id, o.created_at, o.paid_at, o.status, o.gateway, o.amount_paise, o.invoice_no, o.checked_at,
      coalesce(c.name, o.course_name, 'Deleted course') as plan, cp.code as coupon,
      u.id as user_id, u.de_id, u.name, u.phone, ${personSql()},
      (select p.raw from payments p where p.order_id = o.id order by p.verified_at limit 1) as raw,
      ${hasAccess} as has_access,
      (select count(*)::int from orders o2 where o2.user_id = o.user_id and o2.course_id is not distinct from o.course_id) as tries
    from orders o
      left join courses c on c.id = o.course_id
      left join coupons cp on cp.id = o.coupon_id
      join users u on u.id = o.user_id
    where true ${tabSql(f.tab)} ${filterSql(f)}
    order by o.created_at desc limit ${limit}`;
}

/** Counts per tab for the same filters. */
export async function tabCounts(f: Filters) {
  const [n] = await sql`
    select count(*) filter (where ${unconfirmed} and not ${hasAccess})::int as stuck,
      count(*) filter (where ${unconfirmed})::int as unconf,
      count(*) filter (where o.status = 'paid')::int as paid,
      count(*)::int as all
    from orders o join users u on u.id = o.user_id where true ${filterSql(f)}`;
  return n as Record<Tab, number>;
}

/** What a row's status means in plain words. */
export function statusText(r: { status: string; has_access: boolean }) {
  if (r.status === 'paid') return 'Paid';
  if (r.has_access) return 'Not confirmed · has the plan now';
  return r.status === 'failed' ? 'Payment failed' : 'Left checkout';
}
