import 'server-only';
import webpush from 'web-push';
import { sql } from './db';

/**
 * Free push notifications (Web Push). Browsers and the Android app (it delegates notifications to Chrome)
 * deliver them; no paid service is involved. The VAPID key pair is made once and kept in app_settings
 * (server-only table), so there is nothing to configure.
 */

/** Who gets it. `user` (one account, any role) is for "send a test to me". */
export type Audience = { exam?: string; hasPlan?: string; notPlan?: string; user?: string };

let keys: { publicKey: string; privateKey: string } | null = null;

export async function vapidKeys() {
  if (keys) return keys;
  const read = async () => {
    const rows = await sql`select key, value from app_settings where key in ('vapid_public', 'vapid_private')`;
    const get = (k: string) => rows.find(r => r.key === k)?.value as string | undefined;
    return get('vapid_public') && get('vapid_private') ? { publicKey: get('vapid_public')!, privateKey: get('vapid_private')! } : null;
  };
  let k = await read();
  if (!k) {
    const fresh = webpush.generateVAPIDKeys();
    // Two servers starting at once: the first pair saved wins and both read it back.
    await sql`insert into app_settings (key, value) values ('vapid_public', ${fresh.publicKey}), ('vapid_private', ${fresh.privateKey}) on conflict (key) do nothing`;
    k = await read();
  }
  keys = k!;
  return keys;
}

/** SQL filter on users u for an audience (target exam, owns a plan, does not own a plan). */
export function audienceSql(a: Audience) {
  const active = (course: string) => sql`exists (select 1 from entitlements e where e.user_id = u.id and e.course_id = ${course}
    and e.starts_at <= now() and (e.ends_at is null or e.ends_at > now()))`;
  if (a.user) return sql`u.id = ${a.user}`;
  return sql`u.role = 'student'
    ${a.exam ? sql`and u.target_exam = ${a.exam}` : sql``}
    ${a.hasPlan ? sql`and ${active(a.hasPlan)}` : sql``}
    ${a.notPlan ? sql`and not ${active(a.notPlan)}` : sql``}`;
}

/** Students and devices an audience reaches now. */
export async function audienceSize(a: Audience) {
  const [r] = await sql`
    select count(distinct u.id)::int as students, count(distinct s.id)::int as devices
    from users u left join push_subscriptions s on s.user_id = u.id where ${audienceSql(a)}`;
  return { students: r.students as number, devices: r.devices as number };
}

/** Sends one notification to every device in its audience. Safe to call twice: only one caller claims it. */
export async function sendNotification(id: string) {
  const [n] = await sql`update notifications set status = 'sending' where id = ${id} and status = 'scheduled' and send_at <= now() returning *`;
  if (!n) return null;
  const k = await vapidKeys();
  const subs = await sql`
    select s.id, s.endpoint, s.p256dh, s.auth from push_subscriptions s join users u on u.id = s.user_id
    where ${audienceSql(n.audience as Audience)}`;
  const payload = JSON.stringify({ title: n.title, body: n.body, url: `/api/n/${n.id}`, tag: n.kind === 'daily' ? 'daily-test' : n.id });
  let delivered = 0;
  const gone: string[] = [];
  const failed: string[] = [];
  for (let i = 0; i < subs.length; i += 50) {
    const batch = subs.slice(i, i + 50);
    const res = await Promise.allSettled(batch.map(s => webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
      { vapidDetails: { subject: 'mailto:contact@deeducare.com', publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 12 * 3600, urgency: 'normal' },
    )));
    res.forEach((r, j) => {
      if (r.status === 'fulfilled') delivered++;
      else if ([404, 410].includes((r.reason as { statusCode?: number })?.statusCode ?? 0)) gone.push(batch[j].id);
      else failed.push(batch[j].id);
    });
  }
  // The student turned notifications off or uninstalled: forget the device. Repeated failures: drop after 5.
  if (gone.length) await sql`delete from push_subscriptions where id = any(${gone})`;
  if (failed.length) {
    await sql`update push_subscriptions set fails = fails + 1 where id = any(${failed})`;
    await sql`delete from push_subscriptions where fails >= 5`;
  }
  const ok = subs.map(s => s.id).filter(x => !gone.includes(x) && !failed.includes(x));
  if (ok.length) await sql`update push_subscriptions set last_sent_at = now(), fails = 0 where id = any(${ok})`;
  await sql`update notifications set status = 'sent', sent_at = now(), recipients = ${subs.length}, delivered = ${delivered} where id = ${id}`;
  return { recipients: subs.length, delivered };
}

/** Sends every scheduled notification that is due. Cheap when there is none. */
export async function sendDue() {
  const due = await sql`select id from notifications where status = 'scheduled' and send_at <= now() order by send_at limit 10`;
  for (const d of due) await sendNotification(d.id).catch(() => null);
  return due.length;
}

/**
 * Today's daily-test reminder, once per exam per day (India time). Goes to students preparing for an exam
 * that has a daily test today. Returns how many reminders were created.
 */
export async function queueDailyReminders() {
  const [{ on }] = await sql`select coalesce((select value from app_settings where key = 'push_daily'), 'on') as on`;
  if (on === 'off') return 0;
  const exams = await sql`
    select e.code, e.name from exams e
    where e.status = 'live' and exists (select 1 from users u join push_subscriptions s on s.user_id = u.id where u.target_exam = e.code)
      and (exists (select 1 from tests t where t.exam_id = e.id and t.type = 'daily' and t.status = 'live' and (t.live_from is null or t.live_from <= now()))
        or (select count(*) from questions q where q.exam_id = e.id and q.status = 'live') >= 5)`;
  let made = 0;
  for (const e of exams) {
    const [row] = await sql`
      insert into notifications (kind, day_key, title, body, url, audience, send_at)
      values ('daily', ${'daily-' + e.code + '-' + new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)},
        ${`Today's ${e.name} daily test is live`}, 'Free · about 15 minutes. Take it now and keep your streak going.',
        ${'/daily/' + encodeURIComponent(String(e.code).toLowerCase())}, ${sql.json({ exam: e.code })}, now())
      on conflict (day_key) do nothing returning id`;
    if (row) made++;
  }
  return made;
}
