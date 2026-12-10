import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/server/auth';
import { PushStep } from '@/components/push-opt-in';

export const metadata = { title: 'Reminders' };

/** Last sign-up step: turn on the daily-test reminder, or skip. */
export default async function NotifyStep({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const u = await currentUser();
  if (!u) redirect('/login');
  const n = (await searchParams).next ?? '/';
  const next = n.startsWith('/') && !n.startsWith('//') ? n : '/';
  return (
    <main className="auth">
      <div className="card" style={{ maxWidth: 520, width: '100%', padding: 32 }}>
        <PushStep next={next} />
      </div>
    </main>
  );
}
