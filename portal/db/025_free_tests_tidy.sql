-- Free tests, tidied: one "Free Tests" folder per exam for tests the team uploads, a separate "Quick Practice"
-- folder for the 5-question tests the portal makes by itself, and one naming pattern:
--   {EXAM} Free Test 01, 02 …   (team uploads, numbered in the order they open)
--   {EXAM} Quick Practice · 21 Dec   (made automatically)
--   {EXAM} Free Mock 01, {EXAM} Free Sectional · QA 01   (free mocks and sectionals)
-- Every renamed test keeps its old name in blueprint.old_name.

-- A typo'd go-live year on one SNAP test.
update tests set live_from = live_from + interval '10 years' where slug = 'sanp-d-20261216' and live_from < '2020-01-01';

-- Folders.
update catalog_nodes set name = 'CAT Free Tests', sub = 'Free practice tests by our faculty · keep practising for CAT 2027', course_id = null, test_types = null, is_free = true where id = 'cat-daily';
update catalog_nodes set name = 'MBA-CET Free Tests', sub = 'A new free test every day · free till MAH-MBA-CET 2027', is_free = true where id = 'cet-daily';
update catalog_nodes set name = 'SNAP Free Tests', sub = 'Free till 31 Dec 2026 · 20 questions each', is_free = true where id = 'snap-daily';
insert into catalog_nodes (id, parent_id, name, sub, exam_group, exam_id, is_free, sort)
select q.id, q.parent, q.name, '5 random questions · 10 min · made automatically each day', 'mba', n.exam_id, true, n.sort + 1
from (values ('cat-quick', 'cat', 'cat-daily', 'CAT Quick Practice'), ('cet-quick', 'cet', 'cet-daily', 'MBA-CET Quick Practice'), ('snap-quick', 'snap', 'snap-daily', 'SNAP Quick Practice')) as q(id, parent, sib, name)
join catalog_nodes n on n.id = q.sib
on conflict (id) do update set name = excluded.name, sub = excluded.sub, is_free = true;

-- Tests the portal made by itself → Quick Practice.
with auto as (
  select t.id, x.code, coalesce(substring(t.slug from '(\d{8})(-old)?$'), to_char(t.created_at at time zone 'Asia/Kolkata', 'YYYYMMDD')) as d
  from tests t join exams x on x.id = t.exam_id
  where t.type = 'daily' and x.code in ('CAT', 'MBA-CET', 'SNAP')
    and (coalesce(t.blueprint->>'auto', '') = 'true' or (t.duration_min = 10 and (select count(*) from test_questions q where q.test_id = t.id) <= 5)))
update tests t set
  blueprint = t.blueprint || jsonb_build_object('auto', true, 'old_name', coalesce(t.blueprint->>'old_name', t.name)),
  name = a.code || ' Quick Practice · ' || ltrim(to_char(to_date(a.d, 'YYYYMMDD'), 'DD Mon'), '0'),
  node_id = case a.code when 'CAT' then 'cat-quick' when 'MBA-CET' then 'cet-quick' else 'snap-quick' end
from auto a where a.id = t.id;

-- Team uploads → Free Tests, numbered in the order they open.
with manual as (
  select t.id, x.code, row_number() over (partition by x.code order by
      (t.slug like 'snap-dt-%' or t.slug like 'sanp-%'),
      coalesce(substring(t.slug from '(\d{8})$'), to_char(coalesce(t.live_from, t.created_at) at time zone 'Asia/Kolkata', 'YYYYMMDD')), t.slug) as n
  from tests t join exams x on x.id = t.exam_id
  where t.type = 'daily' and t.status in ('live', 'draft') and x.code in ('CAT', 'MBA-CET', 'SNAP') and coalesce(t.blueprint->>'auto', '') <> 'true')
update tests t set
  blueprint = t.blueprint || jsonb_build_object('old_name', coalesce(t.blueprint->>'old_name', t.name)),
  name = m.code || ' Free Test ' || lpad(m.n::text, 2, '0'),
  node_id = case m.code when 'CAT' then 'cat-daily' when 'MBA-CET' then 'cet-daily' else 'snap-daily' end
from manual m where m.id = t.id;

-- Free mocks and sectionals.
update tests t set blueprint = t.blueprint || jsonb_build_object('old_name', coalesce(t.blueprint->>'old_name', t.name)),
  name = 'MBA-CET Free Mock ' || substring(t.slug from '(\d+)$')
where t.slug in ('cet-fm-01', 'cet-fm-02') and t.is_free;
update tests t set blueprint = t.blueprint || jsonb_build_object('old_name', coalesce(t.blueprint->>'old_name', t.name)),
  name = 'MBA-CET Free Sectional · ' || upper(substring(t.slug from '^cet-([a-z]+)-sectional')) || ' ' || substring(t.slug from '(\d+)$')
where t.slug ~ '^cet-(lr|ar|qa|varc)-sectional-\d+$' and t.is_free;
update tests t set blueprint = t.blueprint || jsonb_build_object('old_name', coalesce(t.blueprint->>'old_name', t.name)), name = 'CAT Free Mock 01'
where t.slug = 'cat-fl-01' and t.is_free;

insert into schema_migrations (name) values ('025_free_tests_tidy') on conflict do nothing;
