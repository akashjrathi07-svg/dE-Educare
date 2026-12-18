import { redirect } from 'next/navigation';
import { createSession, currentUser } from '@/lib/server/auth';
import { hkUseLoginToken } from '@/lib/server/hackathon';

/**
 * The website's hackathon form sends a brand-new student here with a one-time link (30 minutes, single use).
 * They are signed in for 3 days and land on their Hackathon page; the first OTP login later makes it permanent.
 */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get('t') ?? '';
  if (await currentUser()) redirect('/hackathon');
  const userId = await hkUseLoginToken(t);
  if (!userId) redirect('/login?next=%2Fhackathon');
  await createSession(userId, true, 3);
  redirect('/hackathon?welcome=1');
}
