import { currentUser, canAccess } from '@/lib/server/auth';
import { paymentRows, readFilters, statusText } from '../query';

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Quote everything; neutralise spreadsheet formulas.
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
};
const ist = (d: Date | null) => d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '';

/** The Payments list, with the same filters as the page, as a CSV that opens in Excel. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !canAccess(u.role, 'payments')) return new Response('Not allowed', { status: 403 });
  const f = readFilters(Object.fromEntries(new URL(req.url).searchParams));
  const rows = await paymentRows(f, 5000);
  const head = ['Name', 'Mobile', 'Email', 'Plan', 'Amount (Rs)', 'Coupon', 'Checkout started', 'Status', 'Has the plan now', 'Follow up', 'Checkout tries', 'Invoice', 'Last active', 'Preparing for', 'City', 'DE ID'];
  const lines = rows.map(r => [
    r.name, r.phone, r.email, r.plan, Number(r.amount_paise) / 100, r.coupon, ist(r.created_at), statusText(r as never),
    r.has_access ? 'Yes' : 'No', r.status !== 'paid' && !r.has_access ? 'Yes' : '', r.tries, r.invoice_no, ist(r.last_active_at), r.target_exam, r.city, r.de_id,
  ].map(cell).join(','));
  return new Response('﻿' + [head.map(cell).join(','), ...lines].join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="payments-${f.tab}-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'no-store' },
  });
}
