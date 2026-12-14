import 'server-only';
import { cache } from 'react';
import { sql } from './db';
import type { User } from './auth';
import { CET27, cet27Live } from '@/lib/offers';

/**
 * Should this student see the CET27 offer (top strip, pop-up, banner)?
 * Yes for MBA students while the offer runs, unless they already have the CET Test Series.
 */
export const showCet27 = cache(async function showCet27(u: User): Promise<boolean> {
  if (!cet27Live() || u.exam_group !== 'mba') return false;
  const [owned] = await sql`
    select 1 from entitlements e join courses c on c.id = e.course_id
    where e.user_id = ${u.id} and c.slug = ${CET27.plan} and e.starts_at <= now() and (e.ends_at is null or e.ends_at > now()) limit 1`;
  return !owned;
});
