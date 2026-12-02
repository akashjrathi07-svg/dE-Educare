-- 1. Courses can be deleted from Admin → Courses.
--    Payment records stay (with the plan's name copied onto the order); students' access to the course ends.
alter table orders add column if not exists course_name text;
update orders o set course_name = c.name from courses c where c.id = o.course_id and o.course_name is null;
alter table orders alter column course_id drop not null;
alter table orders drop constraint if exists orders_course_id_fkey;
alter table orders add constraint orders_course_id_fkey foreign key (course_id) references courses(id) on delete set null;
alter table entitlements drop constraint if exists entitlements_course_id_fkey;
alter table entitlements add constraint entitlements_course_id_fkey foreign key (course_id) references courses(id) on delete cascade;
alter table batches drop constraint if exists batches_course_id_fkey;
alter table batches add constraint batches_course_id_fkey foreign key (course_id) references courses(id) on delete set null;

-- 2. One-timer tests (SNAP, CET, XAT, CMAT…): sections a student has submitted early. They stay locked.
alter table attempts add column if not exists closed_sections int[] not null default '{}';

-- 3. SNAP Daily Free Test folder on the Tests screen, like CAT's and CET's.
insert into catalog_nodes (id, parent_id, exam_group, exam_id, name, sub, sort, is_free)
select 'snap-daily', 'snap', 'mba', e.id, 'SNAP Daily Free Test', 'New 20-question test every day', 116, true
from exams e where e.code = 'SNAP'
on conflict (id) do nothing;
update tests t set node_id = 'snap-daily'
from exams e
where e.id = t.exam_id and e.code = 'SNAP' and t.type = 'daily' and (t.node_id is null or t.node_id = 'snap');
