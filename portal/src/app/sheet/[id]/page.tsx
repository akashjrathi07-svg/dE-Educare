import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser, requireUser } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { loadResult } from '@/lib/server/result-data';
import { sheetAccess } from '@/lib/server/sheets';
import { ResponseSheet } from '@/components/response-sheet';
import { PrintButton } from '@/components/print-button';

const UUID = /^[0-9a-f-]{36}$/i;

/** The PDF's file name comes from the page title: "Response sheet - Student - Test". */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  if (!u || !UUID.test(id) || !(await sheetAccess(u, id))) return { title: 'Response sheet' };
  const [r] = await sql`select u.name as student, t.name as test from attempts a join users u on u.id = a.user_id join tests t on t.id = a.test_id where a.id = ${id}`;
  return { title: { absolute: `Response sheet - ${r?.student ?? 'Student'} - ${r?.test ?? 'Test'}` } };
}

/** One attempt's response sheet, ready to save as PDF (students, their mentor, staff). */
export default async function Sheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requireUser(`/sheet/${id}`);
  if (!UUID.test(id)) notFound();
  const access = await sheetAccess(u, id);
  if (!access) notFound();
  const r = await loadResult(id, u.id, access === 'staff');
  if (!r || r.attempt.status !== 'submitted') notFound();
  const [s] = await sql`select name, de_id, phone from users where id = ${r.attempt.user_id}`;
  return (
    <div className="sheet-page" data-theme="light">
      <div className="sheet-bar no-print">
        <Link href={`/results/${id}`} className="btn ghost">← Result and analysis</Link>
        <span className="muted" style={{ fontSize: 13 }}>In the print window choose <b>Save as PDF</b>.</span>
        <PrintButton />
      </div>
      <ResponseSheet r={r} student={{ name: s?.name ?? null, deId: s?.de_id ?? null, phone: access === 'staff' ? s?.phone : null }} />
    </div>
  );
}
