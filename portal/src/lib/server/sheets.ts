import 'server-only';
import { sql } from './db';
import type { User } from './auth';
import { mentorCanSeeAttempt } from './mentor';

export const isStaff = (u: User) => ['admin', 'content', 'faculty', 'support'].includes(u.role);

/** Who may open an attempt's response sheet: the student, staff, or the student's mentor. 'staff' sees solutions always. */
export async function sheetAccess(u: User, attemptId: string): Promise<'own' | 'staff' | null> {
  if (isStaff(u)) return 'staff';
  if (u.role === 'mentor' && (await mentorCanSeeAttempt(u.id, attemptId))) return 'staff';
  const [a] = await sql`select 1 from attempts where id = ${attemptId} and user_id = ${u.id}`;
  return a ? 'own' : null;
}
