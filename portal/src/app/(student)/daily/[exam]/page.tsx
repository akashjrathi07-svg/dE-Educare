import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { ensureDailyTest } from '@/lib/server/attempts';
import { freeFolder } from '@/lib/server/free';

const ALIAS: Record<string, string> = { cat: 'CAT', cet: 'MBA-CET', 'mba-cet': 'MBA-CET', omet: 'SNAP', snap: 'SNAP', nmat: 'NMAT', xat: 'XAT', cmat: 'CMAT' };

/** /daily/cet → the student's next free test for the exam (newest upload they haven't done). Linked from the website and the dashboard. */
export default async function Daily({ params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  const u = await requireUser(`/daily/${exam}`);
  const code = ALIAS[exam.toLowerCase()] ?? exam.toUpperCase();
  const id = await ensureDailyTest(code, u.id);
  if (!id) {
    const folder = freeFolder(code);
    if (folder) redirect(`/tests?node=${folder}`);
    return <div className="empty">Free tests for this exam aren’t available yet. <Link href="/daily/cet">Take a free MBA-CET test</Link></div>;
  }
  const [t] = await sql`select slug from tests where id = ${id}`;
  redirect(`/test/${t.slug}`);
}
