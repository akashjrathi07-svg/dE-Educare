'use server';
import { revalidatePath } from 'next/cache';
import { staffOrThrow } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import crypto from 'node:crypto';
import { audienceSize, sendNotification, type Audience } from '@/lib/server/push';

const UUID = /^[0-9a-f-]{36}$/i;
const done = () => revalidatePath('/admin/notify');

/** Keeps only known audience keys with valid values. */
function cleanAudience(a: Audience): Audience {
  const out: Audience = {};
  if (a.exam && /^[A-Z0-9-]{2,12}$/.test(a.exam)) out.exam = a.exam;
  if (a.hasPlan && UUID.test(a.hasPlan)) out.hasPlan = a.hasPlan;
  if (a.notPlan && UUID.test(a.notPlan)) out.notPlan = a.notPlan;
  return out;
}

/** A portal page ("/plans") or a deeducare.com page. */
function cleanUrl(url: string, websiteOk: boolean) {
  const u = url.trim();
  if (/^\/(?!\/)/.test(u)) return u;
  if (websiteOk && /^https:\/\/(www\.|portal\.)?deeducare\.com(\/|$)/.test(u)) return u;
  return null;
}

export async function previewAudience(a: Audience) {
  await staffOrThrow('notify');
  return audienceSize(cleanAudience(a));
}

export type PushInput = { title: string; body: string; url: string; audience: Audience; sendAt: string | null; testOnly?: boolean };

/** Sends a push now, schedules it, or sends it only to your own devices as a test. */
export async function createPush(p: PushInput) {
  const me = await staffOrThrow('notify');
  const title = p.title.trim(), body = p.body.trim();
  if (!title || title.length > 80) return { ok: false, message: 'Write a title (up to 80 characters).' };
  if (body.length > 220) return { ok: false, message: 'Keep the message under 220 characters so it fits on a phone.' };
  const url = cleanUrl(p.url || '/', false);
  if (!url) return { ok: false, message: 'The link must be a portal page, like /plans or /checkout?plan=cet-ts.' };
  const audience = p.testOnly ? { user: me.id } : cleanAudience(p.audience);
  let sendAt = new Date();
  if (p.sendAt && !p.testOnly) {
    sendAt = new Date(p.sendAt + ':00+05:30');
    if (isNaN(sendAt.getTime()) || sendAt.getTime() < Date.now() - 60_000) return { ok: false, message: 'Pick a time in the future (India time).' };
  }
  const [n] = await sql`insert into notifications (kind, title, body, url, audience, send_at, created_by)
    values ('push', ${p.testOnly ? '[Test] ' + title : title}, ${body}, ${url}, ${sql.json(audience as never)}, ${sendAt}, ${me.id}) returning id`;
  if (sendAt.getTime() > Date.now() + 30_000) {
    done();
    return { ok: true, message: `Scheduled for ${sendAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` };
  }
  const r = await sendNotification(n.id);
  done();
  if (!r?.recipients) return { ok: true, message: p.testOnly ? 'None of your devices has notifications on. Tap Turn on in “Notifications on this device” at the top of this page (on your phone too), then send the test again.' : 'Nobody in that group has notifications on yet, so it reached 0 devices. Students turn them on from the card on their dashboard or in Profile.' };
  return { ok: true, message: `Sent to ${r.delivered} of ${r.recipients} device${r.recipients === 1 ? '' : 's'}` };
}

export async function cancelPush(id: string) {
  await staffOrThrow('notify');
  if (!UUID.test(id)) return { ok: false, message: 'Not found' };
  const [r] = await sql`update notifications set status = 'cancelled' where id = ${id} and status = 'scheduled' returning id`;
  done();
  return r ? { ok: true, message: 'Cancelled' } : { ok: false, message: 'It has already gone out.' };
}

export async function setDailyReminder(on: boolean) {
  const me = await staffOrThrow('notify');
  await sql`insert into app_settings (key, value, updated_by) values ('push_daily', ${on ? 'on' : 'off'}, ${me.id})
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`;
  done();
  return { ok: true, message: on ? 'Daily test reminder is on (8:00 am every day)' : 'Daily test reminder is off' };
}

export type PromoInput = {
  id: string | null; kind: 'banner' | 'popup'; title: string; body: string; cta: string; url: string;
  places: string[]; audience: Audience; startsAt: string; endsAt: string; active: boolean; image: string;
};
const PLACES = ['dashboard', 'tests', 'results', 'practice', 'plans'];

export async function savePromo(p: PromoInput) {
  const me = await staffOrThrow('notify');
  if (!['banner', 'popup'].includes(p.kind)) return { ok: false, message: 'Pick banner or pop-up' };
  const title = p.title.trim(), body = p.body.trim(), cta = p.cta.trim() || 'Know more';
  if (!title || title.length > 90) return { ok: false, message: 'Write a heading (up to 90 characters).' };
  if (body.length > 300) return { ok: false, message: 'Keep the text under 300 characters.' };
  const url = cleanUrl(p.url, true);
  if (!url) return { ok: false, message: 'The button link must be a portal page (like /checkout?plan=cet-ts) or a deeducare.com page.' };
  const places = p.places.filter(x => PLACES.includes(x));
  if (!places.length) return { ok: false, message: 'Pick at least one page to show it on.' };
  const at = (d: string) => (d ? new Date(d + 'T00:00:00+05:30') : null);
  const startsAt = at(p.startsAt), endsAt = p.endsAt ? new Date(p.endsAt + 'T23:59:59+05:30') : null;
  if (startsAt && endsAt && endsAt <= startsAt) return { ok: false, message: 'The end date must be after the start date.' };
  const audience = sql.json(cleanAudience(p.audience) as never);
  const image = /^\/(media\/[0-9a-f-]{36}|offers\/[a-z0-9-]+\.(webp|png|jpe?g))$/i.test(p.image ?? '') ? p.image : null;
  if (p.id && UUID.test(p.id)) {
    await sql`update promos set kind = ${p.kind}, title = ${title}, body = ${body}, cta = ${cta}, url = ${url}, places = ${places},
      audience = ${audience}, starts_at = ${startsAt}, ends_at = ${endsAt}, active = ${p.active}, image_url = ${image} where id = ${p.id}`;
  } else {
    await sql`insert into promos (kind, title, body, cta, url, places, audience, starts_at, ends_at, active, image_url, created_by)
      values (${p.kind}, ${title}, ${body}, ${cta}, ${url}, ${places}, ${audience}, ${startsAt}, ${endsAt}, ${p.active}, ${image}, ${me.id})`;
  }
  done();
  return { ok: true, message: p.active ? 'Saved. Students see it on their next page.' : 'Saved as off. Turn it on when ready.' };
}

export async function setPromoActive(id: string, active: boolean) {
  await staffOrThrow('notify');
  if (!UUID.test(id)) return { ok: false, message: 'Not found' };
  await sql`update promos set active = ${active} where id = ${id}`;
  done();
  return { ok: true, message: active ? 'On. Students see it on their next page.' : 'Off' };
}

export async function deletePromo(id: string) {
  await staffOrThrow('notify');
  if (!UUID.test(id)) return { ok: false, message: 'Not found' };
  await sql`delete from promos where id = ${id}`;
  done();
  return { ok: true, message: 'Deleted' };
}

/** Stores a banner / pop-up image (PNG, JPEG or WebP, up to 2 MB) and returns its /media URL. */
export async function uploadPromoImage(fd: FormData): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  await staffOrThrow('notify');
  const file = fd.get('file');
  if (!(file instanceof Blob)) return { ok: false, message: 'No image' };
  if (file.size > 2 * 1024 * 1024) return { ok: false, message: 'Image is larger than 2 MB. Export it as JPEG or WebP at the suggested size.' };
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
    : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg'
    : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : '';
  if (!mime) return { ok: false, message: 'Use a PNG, JPEG or WebP image' };
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  const [row] = await sql`insert into media (mime, bytes, sha256) values (${mime}, ${bytes}, ${sha})
    on conflict (sha256) do update set sha256 = excluded.sha256 returning id`;
  return { ok: true, url: '/media/' + row.id };
}
