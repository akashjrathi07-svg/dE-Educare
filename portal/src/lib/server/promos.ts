import 'server-only';
import { sql } from './db';
import type { User } from './auth';
import type { Promo } from '@/components/promos';

/** Banners and pop-ups this student should see now (running, on, and matching their exam and plans). */
export async function activePromos(u: User): Promise<Promo[]> {
  const rows = await sql`
    select p.id, p.kind, p.title, p.body, p.cta, p.url, p.places, p.image_url from promos p
    where p.active and (p.starts_at is null or p.starts_at <= now()) and (p.ends_at is null or p.ends_at > now())
      and (p.audience->>'exam' is null or p.audience->>'exam' = ${u.target_exam ?? ''})
      and (p.audience->>'hasPlan' is null or exists (select 1 from entitlements e where e.user_id = ${u.id} and e.course_id = (p.audience->>'hasPlan')::uuid and (e.ends_at is null or e.ends_at > now())))
      and (p.audience->>'notPlan' is null or not exists (select 1 from entitlements e where e.user_id = ${u.id} and e.course_id = (p.audience->>'notPlan')::uuid and (e.ends_at is null or e.ends_at > now())))
    order by p.created_at desc limit 10`;
  return rows.map(r => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, cta: r.cta, url: r.url, places: r.places, image: r.image_url ?? '' }));
}
