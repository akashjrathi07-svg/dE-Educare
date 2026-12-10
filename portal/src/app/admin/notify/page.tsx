import Link from 'next/link';
import { requireStaff } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { sendDue } from '@/lib/server/push';
import { Head } from '../ui';
import { PushPanel, PromoPanel, type Ref } from './notify-client';

export const metadata = { title: 'Notifications' };

const when = (d: Date | null) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');
const day = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : '');

/**
 * Admin → Notifications. Push: free phone/browser notifications (the daily-test reminder goes out by itself at
 * 8 am). Banners & pop-ups: messages inside the portal on the pages you pick, hidden from students who own the plan.
 */
export default async function Notify({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaff('notify');
  await sendDue().catch(() => 0);
  const tab = (await searchParams).tab === 'promos' ? 'promos' : 'push';
  const [exams, courses, [subs], byExam, history, [daily], promos] = await Promise.all([
    sql`select code, name from exams where status in ('live', 'soon') order by sort`,
    sql`select id, name, slug, status from courses order by sort`,
    sql`select count(*)::int as devices, count(distinct user_id)::int as students, (select count(*)::int from users where role = 'student') as total from push_subscriptions`,
    sql`select coalesce(u.target_exam, 'Not set') as exam, count(distinct s.user_id)::int as n from push_subscriptions s join users u on u.id = s.user_id group by 1 order by 2 desc`,
    sql`select id, kind, title, body, url, audience, send_at, status, sent_at, recipients, delivered, clicks from notifications order by coalesce(sent_at, send_at) desc limit 40`,
    sql`select coalesce((select value from app_settings where key = 'push_daily'), 'on') as on`,
    sql`select * from promos order by active desc, created_at desc`,
  ]);
  const ex: Ref[] = exams.map(e => ({ id: e.code, name: e.name }));
  const co: Ref[] = courses.map(c => ({ id: c.id, name: c.name + (c.status !== 'live' ? ' (not on sale)' : ''), slug: c.slug }));
  return (
    <>
      <Head title="Notifications" sub="Free push notifications to phones and computers, and banners and pop-ups inside the portal" />
      <nav className="seg" aria-label="Section">
        <Link href="/admin/notify" aria-current={tab === 'push'}>Push notifications</Link>
        <Link href="/admin/notify?tab=promos" aria-current={tab === 'promos'}>Banners & pop-ups</Link>
      </nav>
      {tab === 'push' ? (
        <PushPanel exams={ex} courses={co} dailyOn={daily.on !== 'off'}
          stats={{ devices: subs.devices, students: subs.students, total: subs.total, byExam: byExam.map(b => ({ exam: b.exam, n: b.n })) }}
          history={history.map(h => ({
            id: h.id, kind: h.kind, title: h.title, body: h.body, url: h.url, audience: h.audience, status: h.status,
            when: when(h.sent_at ?? h.send_at), recipients: h.recipients, delivered: h.delivered, clicks: h.clicks,
          }))} />
      ) : (
        <PromoPanel exams={ex} courses={co}
          promos={promos.map(p => ({
            id: p.id, kind: p.kind, title: p.title, body: p.body, cta: p.cta, url: p.url, places: p.places, audience: p.audience,
            startsAt: day(p.starts_at), endsAt: day(p.ends_at), active: p.active, image: p.image_url ?? '', views: p.views, clicks: p.clicks, closes: p.closes,
            running: p.active && (!p.starts_at || p.starts_at <= new Date()) && (!p.ends_at || p.ends_at > new Date()),
          }))} />
      )}
    </>
  );
}
