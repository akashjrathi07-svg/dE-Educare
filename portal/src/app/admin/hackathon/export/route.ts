import { currentUser, canAccess } from '@/lib/server/auth';
import { PERSON_HEAD, ist, personCells, sheetResponse } from '@/lib/server/sheet';
import { HK_ROUNDS, HK_SOURCES } from '@/lib/server/hackathon';
import { hkRows, readHkFilters, scoreText } from '../query';

/** Hackathon registrations, filtered like the page. Same person columns as the Students and Payments sheets. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !canAccess(u.role, 'hackathon')) return new Response('Not allowed', { status: 403 });
  const f = readHkFilters(Object.fromEntries(new URL(req.url).searchParams));
  const { rows, rounds } = await hkRows(f, 20000);
  const label = Object.fromEntries(HK_ROUNDS);
  const head = [...PERSON_HEAD, 'College', 'College code', 'Degree', 'Year', 'Appearing for CET 2027', 'Other exams', 'Joined at level', 'Source', 'Referred by', 'Registered on', 'On portal', 'Contacted', 'In group', 'Notes', ...rounds.map(([k]) => label[k])];
  return sheetResponse('hackathon' + (f.college ? '-' + f.college.toLowerCase() : ''), head, rows.map(r => {
    // Students who have not logged in yet: their details come from the registration.
    const person = personCells({ ...r, person_name: r.person_name ?? r.name, person_phone: r.person_phone ?? r.phone, person_email: r.person_email ?? r.email, person_exam: r.person_exam ?? 'MBA-CET' });
    if (!r.on_portal) person[5] = 'Not logged in yet';
    return [...person, r.college_name, r.college_code ?? 'Others', r.degree, r.year, r.cet27, (r.other_exams ?? []).join(', '), `Level ${r.level_joined}`,
      HK_SOURCES[r.source] ?? r.source, r.ref, ist(r.created_at), r.on_portal ? 'Yes' : 'No', ist(r.contacted_at), ist(r.group_at), r.notes, ...rounds.map(([k]) => scoreText(r[k]))];
  }));
}
