import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { loadResult } from '@/lib/server/result-data';
import { isStaff } from '@/lib/server/sheets';
import { ResponseSheet } from '@/components/response-sheet';
import { PrintButton } from '@/components/print-button';

export const maxDuration = 120;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const [t] = UUID.test(testId) ? await sql`select name from tests where id = ${testId}` : [];
  return { title: { absolute: `Response sheets - ${t?.name ?? 'Test'}` } };
}

/**
 * Every student's response sheet for one test in one printable document (one student per page), plus a
 * list to download or WhatsApp each student's own sheet. Staff see all students (or one batch with
 * ?batch=); a mentor sees only students in their own batches.
 */
export default async function Sheets({ params, searchParams }: { params: Promise<{ testId: string }>; searchParams: Promise<{ batch?: string }> }) {
  const { testId } = await params;
  const { batch } = await searchParams;
  const u = await requireUser(`/sheets/${testId}`);
  if (!isStaff(u) && u.role !== 'mentor') redirect('/');
  if (!UUID.test(testId)) notFound();
  const [test] = await sql`select id, name from tests where id = ${testId}`;
  if (!test) notFound();
  const batchId = batch && UUID.test(batch) ? batch : null;
  const mine = u.role === 'mentor';
  // First submitted attempt of each student, in name order.
  const rows = await sql`
    select * from (
      select distinct on (a.user_id) a.id, u.name, u.de_id, u.phone
      from attempts a join users u on u.id = a.user_id
      where a.test_id = ${test.id} and a.status = 'submitted'
        ${batchId ? sql`and exists (select 1 from batch_members m where m.user_id = a.user_id and m.batch_id = ${batchId})` : sql``}
        ${mine ? sql`and exists (select 1 from batch_members m join batches b on b.id = m.batch_id where m.user_id = a.user_id and b.faculty_id = ${u.id})` : sql``}
      order by a.user_id, a.submitted_at) x
    order by name nulls last limit 200`;
  const results = [];
  for (let i = 0; i < rows.length; i += 8) {
    results.push(...(await Promise.all(rows.slice(i, i + 8).map(r => loadResult(r.id, u.id, true)))));
  }
  const base = 'https://portal.deeducare.com';
  const wa = (phone: string, id: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Your DE Educare response sheet for ${test.name}: ${base}/sheet/${id}`)}`;
  return (
    <div className="sheet-page" data-theme="light">
      <div className="sheet-bar no-print" style={{ flexWrap: 'wrap' }}>
        <Link href={mine ? '/admin/mentees?view=tests' : '/admin/tests'} className="btn ghost">← Back</Link>
        <b style={{ flex: 1 }}>{test.name} · {rows.length} student{rows.length === 1 ? '' : 's'}</b>
        <PrintButton label="Download all as one PDF" />
      </div>
      {rows.length === 0 ? <div className="card empty">No student has submitted this test yet.</div> : (
        <div className="card no-print" style={{ maxWidth: 820, margin: '0 auto 16px', padding: 0 }}>
          {rows.map(r => (
            <div key={r.id} className="row" style={{ justifyContent: 'space-between', padding: '10px 16px', borderTop: '1px solid var(--line2)', fontSize: 14 }}>
              <span><b>{r.name ?? 'Student'}</b> <span className="muted mono" style={{ fontSize: 12 }}>{r.phone}</span></span>
              <span className="row" style={{ gap: 8 }}>
                <Link className="btn chip sm" href={`/sheet/${r.id}`}>Their PDF</Link>
                <a className="btn ghost sm" href={wa(r.phone, r.id)} target="_blank" rel="noopener">Send on WhatsApp</a>
              </span>
            </div>
          ))}
        </div>
      )}
      {results.map((r, i) => r && <ResponseSheet key={rows[i].id} r={r} student={{ name: rows[i].name, deId: rows[i].de_id, phone: rows[i].phone }} />)}
    </div>
  );
}
