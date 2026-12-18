'use server';
import { revalidatePath } from 'next/cache';
import { staffOrThrow } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { HK_CODE, HK_ROUNDS, hkCode } from '@/lib/server/hackathon';

const done = () => revalidatePath('/admin/hackathon');
const UUID = /^[0-9a-f-]{36}$/i;

export type CollegeInput = { code: string; name: string; city: string; roundAt: string; contact: string };

/** Adds a partner college, or updates it when the code already exists. */
export async function saveCollege(c: CollegeInput, isNew: boolean) {
  await staffOrThrow('hackathon');
  const code = hkCode(c.code), name = c.name.trim().replace(/\s+/g, ' ');
  if (!HK_CODE.test(code)) return { ok: false, message: 'The code must look like HK-ABC (letters and numbers after HK-).' };
  if (name.length < 3 || name.length > 160) return { ok: false, message: 'Write the college name.' };
  const roundAt = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(c.roundAt) ? (c.roundAt.length === 10 ? c.roundAt + 'T10:00' : c.roundAt) + ':00+05:30' : null;
  if (isNew) {
    const [dup] = await sql`select name from hk_colleges where code = ${code}`;
    if (dup) return { ok: false, message: `${code} is already used by ${dup.name}. Pick another code.` };
  }
  await sql`insert into hk_colleges (code, name, city, round_at, contact)
    values (${code}, ${name}, ${c.city.trim() || null}, ${roundAt}, ${c.contact.trim() || null})
    on conflict (code) do update set name = excluded.name, city = excluded.city, round_at = excluded.round_at, contact = excluded.contact`;
  // Students who typed this college under "Others" before it was added get linked to it.
  const linked = await sql`update hk_registrations set college_code = ${code}, college_name = ${name}
    where college_code is null and lower(regexp_replace(college_name, '[^a-z0-9]', '', 'gi')) = lower(regexp_replace(${name}, '[^a-z0-9]', '', 'gi'))`;
  done();
  return { ok: true, message: isNew ? `${name} added${linked.count ? ` · ${linked.count} earlier sign-ups linked` : ''}. Its QR is ready.` : 'Saved.' };
}

export async function setCollegeActive(code: string, active: boolean) {
  await staffOrThrow('hackathon');
  await sql`update hk_colleges set active = ${active} where code = ${hkCode(code)}`;
  done();
  return { ok: true, message: active ? 'College shown on the website again.' : 'College hidden from the website list. Its sign-ups are kept.' };
}

/** Moves a student to a partner college (e.g. one who picked Others). */
export async function setStudentCollege(id: string, code: string) {
  await staffOrThrow('hackathon');
  if (!UUID.test(id)) return { ok: false, message: 'Not found.' };
  const [c] = await sql`select code, name from hk_colleges where code = ${hkCode(code)}`;
  if (!c) return { ok: false, message: 'Pick a partner college.' };
  await sql`update hk_registrations set college_code = ${c.code}, college_name = ${c.name}, updated_at = now() where id = ${id}`;
  done();
  return { ok: true, message: `Moved to ${c.name}.` };
}

/** The level new sign-ups join at, and which test is each hackathon mock. */
export async function saveHkSettings(level: number, tests: Record<string, string>) {
  const me = await staffOrThrow('hackathon');
  if (![1, 2, 3].includes(level)) return { ok: false, message: 'Pick a level.' };
  const clean = Object.fromEntries(HK_ROUNDS.map(([k]) => [k, tests[k]]).filter(([, v]) => v && UUID.test(v)));
  await sql`insert into app_settings (key, value, updated_by) values ('hk_level', ${String(level)}, ${me.id}), ('hk_tests', ${JSON.stringify(clean)}, ${me.id})
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`;
  done();
  return { ok: true, message: 'Hackathon settings saved.' };
}
