import { queueDailyReminders, sendDue } from '@/lib/server/push';

export const maxDuration = 300;

/**
 * Runs every morning at 8:00 India time (vercel.json): queues today's daily-test reminders and sends every
 * notification that is due. Harmless to call more often: each reminder goes out once per exam per day, and
 * nothing goes out before 7 am India time. If CRON_SECRET is set in Vercel, only Vercel's scheduler may call it.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const hourIST = new Date(Date.now() + 5.5 * 3600_000).getUTCHours();
  const queued = hourIST >= 7 ? await queueDailyReminders() : 0;
  const sent = await sendDue();
  return Response.json({ queued, sent });
}
