'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/server/auth';
import { hkRegister } from '@/lib/server/hackathon';

/** Registers the signed-in student from inside the portal (same rules as the website form). */
export async function joinHackathon(f: { college_code: string; college_name: string; degree: string; year: string; email: string }) {
  const u = await requireUser('/hackathon');
  const r = await hkRegister({
    name: u.name || 'Student', phone: u.phone, email: u.email || f.email, college_code: f.college_code, college_name: f.college_name,
    degree: f.degree, year: f.year, cet27: 'Yes', other_exams: [], consent: true, source: 'website',
  });
  revalidatePath('/hackathon');
  return r.ok ? { ok: true, message: `You're registered from ${r.college}.` } : { ok: false, message: r.error };
}
