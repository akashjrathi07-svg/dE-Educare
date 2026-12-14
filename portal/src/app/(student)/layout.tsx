import Link from 'next/link';
import { requireUser, STAFF_ROLES, adminHome } from '@/lib/server/auth';
import { shellData } from '@/lib/server/shell';
import { Sidebar } from '@/components/sidebar';
import { Guru } from '@/components/guru';
import { after } from 'next/server';
import { syncUnpaidOrders } from '@/lib/server/payments';
import { activePromos } from '@/lib/server/promos';
import { sendDue } from '@/lib/server/push';
import { Promos } from '@/components/promos';
import { PushPrompt } from '@/components/push-opt-in';
import { showCet27 } from '@/lib/server/offers';
import { Cet27Strip, Cet27Popup } from '@/components/cet27-offer';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  // Paid but the browser never confirmed? Ask Razorpay, so access starts without waiting for support.
  await syncUnpaidOrders(u.id).catch(() => 0);
  const [s, promos, cet27] = await Promise.all([shellData(u), activePromos(u).catch(() => []), showCet27(u).catch(() => false)]);
  // Scheduled notifications go out on the next page view after their time (the daily job is a backup).
  after(() => sendDue().catch(() => 0));
  return (
    <div className="shell">
      <Sidebar data={s} />
      <main className="main">
        {cet27 && <Cet27Strip />}
        {STAFF_ROLES.includes(u.role) && (
          <Link href={adminHome(u.role)} className="staff-bar">
            <span><b>Staff access</b> · You’re signed in as {({ admin: 'Super admin', content: 'Content team', faculty: 'Faculty', support: 'Support', mentor: 'Mentor' } as Record<string, string>)[u.role]}</span>
            <span className="staff-bar__go">{u.role === 'mentor' ? 'My students →' : 'Open admin panel →'}</span>
          </Link>
        )}
        <div className="page"><Promos items={promos} />{children}</div>
        <PushPrompt />
        {cet27 && <Cet27Popup />}
      </main>
      <Guru firstName={(u.name ?? 'there').split(' ')[0]} quota={s.guru} />
    </div>
  );
}
