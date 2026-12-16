import Link from 'next/link';
import { requireStaff } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { razorpayConfigured } from '@/lib/server/payments';
import { rupees } from '@/lib/server/shell';
import { Head } from '../ui';
import { CheckAll, OrderActions } from './payments-client';
import { TABS, filterQuery, paymentRows, readFilters, statusText, tabCounts } from './query';

export const metadata = { title: 'Payments' };

const when = (d: Date) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** How a paid order was confirmed. */
function via(gateway: string, raw: Record<string, unknown> | null) {
  if (gateway === 'offline') return 'Enrolled by staff';
  if (gateway === 'free') return 'Free coupon';
  if (!raw) return '';
  if (raw.manual) return 'Unlocked by admin';
  if (raw.synced) return 'Auto-check with Razorpay';
  if (raw.event) return 'Razorpay webhook';
  return 'Student’s browser';
}

/**
 * Every checkout, and whether it unlocked. "Needs a look": not confirmed, and the student has no access to
 * that plan from any other order. Unconfirmed checkouts are also checked on their own when the student opens the portal.
 */
export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff('payments');
  const sp = await searchParams;
  const f = readFilters(sp);
  const tab = f.tab;
  const [rows, n, [hook], plans] = await Promise.all([
    paymentRows(f, 300),
    tabCounts(f),
    sql`select count(*)::int as n, max(verified_at) as last from payments where raw ? 'event'`,
    sql`select id, name from courses order by sort`,
  ]);
  const [all] = await sql`select count(*) filter (where o.status in ('created', 'failed') and o.gateway = 'razorpay'
      and not exists (select 1 from entitlements e where e.user_id = o.user_id and e.course_id = o.course_id and (e.ends_at is null or e.ends_at > now())))::int as stuck
    from orders o where o.created_at > now() - interval '120 days'`;
  const filtered = !!(f.q || f.plan || f.from || f.to || f.exclude);
  const webhookSet = !!process.env.RAZORPAY_WEBHOOK_SECRET;
  return (
    <>
      <Head title="Payments" sub="Every checkout and whether the plan unlocked. Unconfirmed ones are checked with Razorpay automatically when the student opens the portal.">
        <CheckAll n={all.stuck} />
      </Head>

      <div className="grid" style={{ '--min': '220px', '--gap': '10px' } as React.CSSProperties}>
        <div className="card" style={{ padding: 14 }}><div className="eyebrow">Razorpay keys</div><b>{razorpayConfigured() ? '✓ Connected' : '✗ Missing in Vercel'}</b></div>
        <div className="card" style={{ padding: 14 }}>
          <div className="eyebrow">Razorpay webhook</div>
          <b style={{ color: webhookSet && hook.n ? 'var(--ok)' : 'var(--bad)' }}>{!webhookSet ? '✗ Not set up' : hook.n ? `✓ Working · last ${when(hook.last)}` : '… Set up, nothing received yet'}</b>
        </div>
        <div className="card" style={{ padding: 14 }}><div className="eyebrow">Needs a look</div><b style={{ color: all.stuck ? 'var(--bad)' : 'var(--ok)' }}>{all.stuck ? `${all.stuck} not confirmed` : 'Nothing stuck'}</b></div>
      </div>
      {!(webhookSet && hook.n) && (
        <details className="note">
          <summary><b>Set up the webhook</b> so payments unlock even when the student never comes back</summary>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Razorpay Dashboard → Settings → Webhooks → Add new webhook.</li>
            <li>URL: <code>https://portal.deeducare.com/api/webhooks/razorpay</code></li>
            <li>Events: payment.authorized, payment.captured, order.paid, payment.failed. Pick a secret.</li>
            <li>Vercel → the portal project → Settings → Environment Variables: add <code>RAZORPAY_WEBHOOK_SECRET</code> with the same secret, then redeploy.</li>
          </ol>
        </details>
      )}

      <nav className="seg" aria-label="Status">
        {TABS.map(([id, l]) => <Link key={id} href={`/admin/payments?${filterQuery({ ...f, tab: id })}`} aria-current={tab === id}>{l} · {n[id]}</Link>)}
      </nav>
      <form className="card" style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}>
        <input type="hidden" name="tab" value={tab} />
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Search
          <input className="input" name="q" defaultValue={f.q} placeholder="Name, mobile or invoice" /></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Plan
          <select className="input" name="plan" defaultValue={f.plan}>
            <option value="">All plans</option>
            {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>From
          <input className="input" type="date" name="from" defaultValue={f.from} /></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>To
          <input className="input" type="date" name="to" defaultValue={f.to} /></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Leave out
          <input className="input" name="exclude" defaultValue={f.exclude} placeholder="Names or mobiles, comma separated" /></label>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn chip md">Apply</button>
          {filtered && <Link className="btn ghost md" href={`/admin/payments?tab=${tab}`}>Clear</Link>}
          <a className="btn ghost md" href={`/admin/payments/export?${filterQuery(f)}`} download>⬇ Excel</a>
        </div>
      </form>
      <div className="muted" style={{ fontSize: 13 }}>{rows.length === 300 ? 'Showing the latest 300; the Excel has them all.' : `${rows.length} shown${!f.from ? ' · last 120 days unless you pick dates' : ''}`}</div>
      {tab === 'stuck' && rows.length > 0 && <div className="note">Many of these are students who opened checkout and left without paying. <b>Check</b> asks Razorpay; only real payments unlock.</div>}
      {rows.length === 0 && <div className="card empty">{tab === 'stuck' ? 'Nothing stuck: every paid checkout has unlocked.' : 'No payments here.'}</div>}
      <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
        {rows.map(r => {
          const paid = r.status === 'paid';
          return (
            <div key={r.id} className="card" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, alignItems: 'center' }}>
              <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
                <Link href={`/admin/students?open=${r.user_id}`} style={{ fontWeight: 800 }}>{r.name ?? 'New student'}</Link>
                <a href={`tel:${r.phone}`} className="mono muted" style={{ fontSize: 12 }}>{r.phone}</a>
              </div>
              <div className="stack" style={{ '--gap': '2px', fontSize: 13 } as React.CSSProperties}>
                <b>{r.plan}</b><span className="muted">{rupees(Number(r.amount_paise))} · {when(r.created_at)}</span>
              </div>
              <div className="stack" style={{ '--gap': '2px', fontSize: 13 } as React.CSSProperties}>
                {paid ? <span className="tag ok" style={{ alignSelf: 'flex-start' }}>Paid · unlocked</span>
                  : <span className={'tag ' + (r.has_access ? '' : 'bad')} style={{ alignSelf: 'flex-start' }}>{r.has_access ? 'Left checkout · no money taken' : statusText(r as never)}</span>}
                <span className="muted">{paid ? `${via(r.gateway, r.raw)}${r.invoice_no ? ' · ' + r.invoice_no : ''}` : r.has_access ? 'They already have this plan from their paid order' : r.checked_at ? `Razorpay checked ${when(r.checked_at)}` : 'Not checked yet'}</span>
              </div>
              {!paid && !r.has_access && <OrderActions id={r.id} admin={me.role === 'admin'} />}
            </div>
          );
        })}
      </div>
    </>
  );
}
