import 'server-only';
import { sql } from '@/lib/server/db';
import { personSql } from '@/lib/server/sheet';
import { HK_ROUNDS, HK_SOURCES, hkSettings } from '@/lib/server/hackathon';

export type HkFilters = { college: string; level: string; source: string; q: string; portal: string; follow: string };

export function readHkFilters(sp: Record<string, string | undefined>): HkFilters {
  return {
    college: /^(HK-[A-Z0-9]{2,12}|others)$/.test(sp.college ?? '') ? sp.college! : '',
    level: /^[123]$/.test(sp.level ?? '') ? sp.level! : '',
    source: (sp.source ?? '') in HK_SOURCES ? sp.source! : '',
    q: (sp.q ?? '').trim().slice(0, 80),
    portal: sp.portal === 'yes' || sp.portal === 'no' ? sp.portal : '',
    follow: ['new', 'contacted', 'nogroup', 'group'].includes(sp.follow ?? '') ? sp.follow! : '',
  };
}

/** Registrations with their portal account (by mobile) and their score in each hackathon mock that is set up. */
export async function hkRows(f: HkFilters, limit: number) {
  const { tests } = await hkSettings();
  const digits = f.q.replace(/\D/g, '');
  const rounds = HK_ROUNDS.filter(([k]) => tests[k]);
  const rows = await sql`
    select r.*, u.id as user_id, ${personSql()},
      ${rounds.reduce((acc, [k]) => sql`${acc} (select json_build_object('score', a.score, 'max', a.max_score, 'pct', a.percentile, 'rank', a.rank)
          from attempts a where a.user_id = u.id and a.test_id = ${tests[k]!} and a.status = 'submitted' order by a.submitted_at limit 1) as ${sql(k)},`, sql``)}
      (u.id is not null) as on_portal
    from hk_registrations r left join users u on u.phone = r.phone
    where true
      ${f.college === 'others' ? sql`and r.college_code is null` : f.college ? sql`and r.college_code = ${f.college}` : sql``}
      ${f.level ? sql`and r.level_joined = ${Number(f.level)}` : sql``}
      ${f.source ? sql`and r.source = ${f.source}` : sql``}
      ${f.follow === 'new' ? sql`and r.contacted_at is null` : f.follow === 'contacted' ? sql`and r.contacted_at is not null and r.group_at is null` : f.follow === 'nogroup' ? sql`and r.group_at is null` : f.follow === 'group' ? sql`and r.group_at is not null` : sql``}
      ${f.portal === 'yes' ? sql`and u.id is not null` : f.portal === 'no' ? sql`and u.id is null` : sql``}
      ${f.q ? sql`and (r.name ilike ${'%' + f.q + '%'} or r.college_name ilike ${'%' + f.q + '%'} ${digits.length >= 4 ? sql`or r.phone like ${'%' + digits + '%'}` : sql``})` : sql``}
    order by r.created_at desc limit ${limit}`;
  return { rows, rounds };
}

type Score = { score: number | null; max: number | null; pct: number | null; rank: number | null } | null;
export const scoreText = (s: Score) => s ? `${s.score ?? '—'}${s.max ? '/' + s.max : ''}${s.pct != null ? ` · ${s.pct}%ile` : ''}` : '';
