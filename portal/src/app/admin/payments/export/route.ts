import { currentUser, canAccess } from '@/lib/server/auth';
import { PERSON_HEAD, ist, personCells, sheetResponse } from '@/lib/server/sheet';
import { paymentRows, readFilters, statusText } from '../query';

/** The Payments list, filtered like the page. Same person columns as the Students sheet, then the checkout columns. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !canAccess(u.role, 'payments')) return new Response('Not allowed', { status: 403 });
  const f = readFilters(Object.fromEntries(new URL(req.url).searchParams));
  const rows = await paymentRows(f, 5000);
  const head = [...PERSON_HEAD, 'Checkout plan', 'Amount (Rs)', 'Coupon', 'Checkout started', 'Status', 'Has this plan now', 'Follow up', 'Checkout tries', 'Invoice'];
  return sheetResponse(`payments-${f.tab}`, head, rows.map(r => [
    ...personCells(r), r.plan, Number(r.amount_paise) / 100, r.coupon, ist(r.created_at), statusText(r as never),
    r.has_access ? 'Yes' : 'No', r.status !== 'paid' && !r.has_access ? 'Yes' : '', r.tries, r.invoice_no,
  ]));
}
