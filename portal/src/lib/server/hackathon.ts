import 'server-only';
import { z } from 'zod';
import crypto from 'node:crypto';
import { sql } from './db';
import { createUser } from './auth';

/** The four hackathon mocks, in order. Admin picks which test is each. */
export const HK_ROUNDS = [
  ['r1', 'Level 1 · College round'],
  ['r2', 'Level 2 · Mega mock'],
  ['r3', 'Level 3 · All-India mock 1'],
  ['r4', 'Level 3 · All-India mock 2'],
] as const;
export type HkRound = (typeof HK_ROUNDS)[number][0];

export const HK_SOURCES: Record<string, string> = { qr: 'College QR', website: 'Website', referral: 'Referral', class: 'Coaching class', online: 'Online ad' };
export const HK_DEGREES = ['BCom', 'BMS', 'BBA', 'BAF', 'BBI', 'BSc', 'BA', 'BE / BTech', 'Other'];
export const HK_YEARS = ['Final year (TY)', 'Second year', 'Passed out'];
export const HK_EXAMS = ['CAT', 'CMAT', 'SNAP', 'NMAT', 'XAT'];

export const hkCode = (s: string) => s.trim().toUpperCase();
export const HK_CODE = /^HK-[A-Z0-9]{2,12}$/;

/** Site and portal links for a college: the QR opens the website, which fills in the college. */
export const hkLink = (code: string) => `https://deeducare.com/mba-cet-hackathon/?college=${encodeURIComponent(code)}`;

/** Live partner colleges, for the website's college picker. */
export async function hkColleges() {
  return sql<{ code: string; name: string; city: string | null }[]>`
    select code, name, city from hk_colleges where active order by name`;
}

export async function hkSettings() {
  const rows = await sql`select key, value from app_settings where key in ('hk_level', 'hk_tests')`;
  const m = Object.fromEntries(rows.map(r => [r.key, r.value]));
  let tests: Partial<Record<HkRound, string>> = {};
  try { tests = JSON.parse(m.hk_tests || '{}'); } catch { /* keep empty */ }
  const level = Math.min(3, Math.max(1, Number(m.hk_level) || 1));
  return { level, tests };
}

const opt = (max: number) => z.string().trim().max(max).optional().transform(v => v || null);
const Input = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().transform(v => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')).refine(v => /^[6-9]\d{9}$/.test(v), 'phone'),
  email: z.string().trim().toLowerCase().max(120).email(),
  college_code: opt(20).transform(v => (v ? hkCode(v) : null)),
  college_name: opt(160),
  degree: opt(30), year: opt(30), cet27: opt(20),
  other_exams: z.array(z.string().max(10)).max(6).optional().transform(v => (v ?? []).filter(x => HK_EXAMS.includes(x))),
  consent: z.union([z.boolean(), z.string()]).transform(v => v === true || v === 'true' || v === '1' || v === 'on'),
  source: opt(20), ref: opt(80),
});

/**
 * Saves a website registration. One per mobile number: registering again updates the details
 * but keeps the first sign-up date and level. The college comes from its code when the code is a partner college.
 */
export type HkResult = { ok: true; again: boolean; college: string; next: string; newAccount: boolean } | { ok: false; error: string };

export async function hkRegister(raw: unknown): Promise<HkResult> {
  const p = Input.safeParse(raw);
  if (!p.success) {
    const f = p.error.issues[0]?.path[0];
    return { ok: false, error: f === 'phone' ? 'Please enter a valid 10-digit mobile number.' : f === 'email' ? 'Please enter a valid email address.' : f === 'name' ? 'Please enter your full name.' : 'Please check the form and try again.' };
  }
  const d = p.data;
  if (!d.consent) return { ok: false, error: 'Please tick the box to get your results and updates on WhatsApp.' };
  const [college] = d.college_code ? await sql`select code, name from hk_colleges where code = ${d.college_code} and active` : [];
  const collegeName = college?.name ?? d.college_name;
  if (!collegeName || collegeName.length < 3) return { ok: false, error: 'Please choose your college, or pick Others and type its name.' };
  const source = d.source && d.source in HK_SOURCES ? d.source : college && d.source !== 'website' ? 'qr' : 'website';
  const { level } = await hkSettings();
  const phone = '+91' + d.phone;
  const [row] = await sql`
    insert into hk_registrations (phone, name, email, college_code, college_name, degree, year, cet27, other_exams, consent, source, ref, level_joined)
    values (${phone}, ${d.name}, ${d.email}, ${college?.code ?? null}, ${collegeName}, ${d.degree}, ${d.year}, ${d.cet27}, ${d.other_exams}, true, ${source}, ${d.ref}, ${level})
    on conflict (phone) do update set name = excluded.name, email = excluded.email,
      college_code = coalesce(excluded.college_code, hk_registrations.college_code),
      college_name = case when excluded.college_code is null and hk_registrations.college_code is not null then hk_registrations.college_name else excluded.college_name end,
      degree = excluded.degree, year = excluded.year, cet27 = excluded.cet27, other_exams = excluded.other_exams,
      ref = coalesce(excluded.ref, hk_registrations.ref), updated_at = now()
    returning (xmax <> 0) as again, college_name`;
  // Every registration gets a portal account. A new account is signed in straight away with a one-time link;
  // an existing one signs in with the usual OTP (so nobody can open someone else's account by typing their number).
  const portal = (process.env.PORTAL_URL || 'https://portal.deeducare.com').replace(/\/$/, '');
  let [user] = await sql`select id, role from users where phone = ${phone}`;
  const newAccount = !user;
  if (!user) [user] = await createUser(phone);
  await sql`update users set name = coalesce(name, ${d.name}), email = coalesce(email, ${d.email}), target_exam = coalesce(target_exam, 'MBA-CET'),
      exam_group = case when onboarded then exam_group else 'mba' end, onboarded = true
    where id = ${user.id} and role = 'student'`;
  if (newAccount) {
    const token = crypto.randomBytes(24).toString('base64url');
    await sql`insert into hk_login_tokens (token_hash, user_id, expires_at)
      values (${crypto.createHash('sha256').update(token).digest('hex')}, ${user.id}, now() + interval '30 minutes')`;
    return { ok: true, again: !!row.again, college: row.college_name, next: `${portal}/api/hackathon/enter?t=${token}`, newAccount: true };
  }
  return { ok: true, again: !!row.again, college: row.college_name, next: `${portal}/login?next=${encodeURIComponent('/hackathon')}&phone=${d.phone}`, newAccount: false };
}

/** Uses a one-time sign-in link from the hackathon form. Returns the user id, or null if it is unknown, used or expired. */
export async function hkUseLoginToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [row] = await sql`update hk_login_tokens set used_at = now()
    where token_hash = ${crypto.createHash('sha256').update(token).digest('hex')} and used_at is null and expires_at > now()
    returning user_id`;
  if (!row) return null;
  // Only accounts whose number is not yet proven by OTP can be opened this way.
  const [u] = await sql`select id from users where id = ${row.user_id} and phone_verified_at is null and role = 'student'`;
  return u?.id ?? null;
}

/** The signed-in student's hackathon registration, the mocks and the group link. */
export async function hkForUser(phone: string) {
  const [[reg], { level, tests }, [grp]] = await Promise.all([
    sql`select * from hk_registrations where phone = ${phone}`,
    hkSettings(),
    sql`select value from app_settings where key = 'hk_group'`,
  ]);
  return { reg: reg ?? null, level, tests, group: grp?.value || '' };
}
