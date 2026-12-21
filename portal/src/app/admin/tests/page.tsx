import Link from 'next/link';
import { requireStaff } from '@/lib/server/auth';
import { sql, testOrder } from '@/lib/server/db';
import { examRefs, TEST_TYPES } from '@/lib/server/admin';
import { Head } from '../ui';
import { Builder, UploadTests } from './tests-client';
import { TestList } from './test-list';

type SP = { new?: string; upload?: string; exam?: string; status?: string; q?: string; page?: string; course?: string; view?: string };

/** What the list shows. Quick Practice (made by the portal) stays out of the way unless asked for. */
const VIEWS = [['', 'Active'], ['free', 'Free tests'], ['quick', 'Quick practice (auto)'], ['pending', 'Drafts & scheduled'], ['archived', 'Archived']] as const;
const PAGE = 50;

export default async function Tests({ searchParams }: { searchParams: Promise<SP> }) {
  await requireStaff('tests');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const view = VIEWS.some(v => v[0] === sp.view) ? sp.view! : '';
  const course = /^[0-9a-f-]{36}$/i.test(sp.course ?? '') || sp.course === 'none' ? sp.course! : '';
  const tab = view === 'free' ? 'free' : course;   // TestList uses it for the course actions
  const auto = sql`coalesce(t.blueprint->>'auto', '') = 'true'`;
  const viewFilter = view === 'quick' ? sql`and ${auto} and t.status <> 'archived'`
    : view === 'free' ? sql`and t.is_free and not ${auto} and t.status <> 'archived'`
    : view === 'pending' ? sql`and not ${auto} and (t.status = 'draft' or (t.status = 'live' and t.live_from > now()))`
    : view === 'archived' ? sql`and t.status = 'archived'`
    : sql`and not ${auto} and t.status <> 'archived'`;
  const courseFilter = course === 'none' ? sql`and not t.is_free and not exists (select 1 from course_tests ct where ct.test_id = t.id)`
    : course ? sql`and exists (select 1 from course_tests ct where ct.test_id = t.id and ct.course_id = ${course})` : sql``;
  const where = sql`where t.owner_id is null ${viewFilter} ${courseFilter} ${sp.exam ? sql`and e.code = ${sp.exam}` : sql``} ${sp.q ? sql`and (t.name ilike ${'%' + sp.q + '%'} or t.slug ilike ${'%' + sp.q + '%'})` : sql``}`;
  const [exams, rows, [{ total }], pool, topicPool, courses, nodes] = await Promise.all([
    examRefs(),
    sql`select t.id, t.slug, t.name, t.type, t.position, t.duration_min, t.is_free, t.status, t.live_from, t.window_end, t.node_id, t.solutions_visibility, t.ranking, t.views, t.created_at, e.code as exam,
          (select count(*)::int from test_questions q where q.test_id = t.id) as q,
          (select count(distinct a.user_id)::int from attempts a where a.test_id = t.id) as started,
          (select count(*)::int from attempts a where a.test_id = t.id and a.status = 'submitted') as attempts,
          coalesce((select array_agg(ct.course_id) from course_tests ct where ct.test_id = t.id), '{}') as course_ids
        from tests t join exams e on e.id = t.exam_id ${where}
        order by ${course && course !== 'none' ? testOrder() : view === 'free' ? sql`e.sort, coalesce(t.live_from, t.created_at) desc, t.name desc` : sql`t.created_at desc, t.sort`}
        limit ${PAGE} offset ${(page - 1) * PAGE}`,
    sql`select count(*)::int as total from tests t join exams e on e.id = t.exam_id ${where}`,
    sql`select e.code as exam, s.code as sec, q.difficulty, count(*)::int as n from questions q join exams e on e.id = q.exam_id join sections s on s.id = q.section_id where q.status = 'live' group by 1, 2, 3`,
    sql`select e.code as exam, s.code as sec, t.name as topic, count(*)::int as n from questions q join exams e on e.id = q.exam_id join sections s on s.id = q.section_id join topics t on t.id = q.topic_id where q.status = 'live' group by 1, 2, 3`,
    sql`select c.id, c.name, c.status, c.price_paise, e.code as exam,
          (select count(*)::int from course_tests ct join tests t on t.id = ct.test_id where ct.course_id = c.id and t.status <> 'archived') as tests,
          (select count(distinct en.user_id)::int from entitlements en where en.course_id = c.id and (en.ends_at is null or en.ends_at > now())) as students
        from courses c left join exams e on e.id = c.exam_id order by c.sort`,
    sql`with recursive tree as (
          select id, parent_id, name, exam_id, name::text as path from catalog_nodes where parent_id is null
          union all select n.id, n.parent_id, n.name, n.exam_id, tree.path || ' › ' || n.name from catalog_nodes n join tree on n.parent_id = tree.id)
        select tree.id, tree.path, e.code as exam from tree left join exams e on e.id = tree.exam_id where e.code is not null order by tree.path`,
  ]);
  const poolMap: Record<string, number> = {};
  for (const p of pool) poolMap[`${p.exam}|${p.sec}|${p.difficulty}`] = p.n;
  for (const p of topicPool) poolMap[`${p.exam}|${p.sec}|t:${p.topic}`] = p.n;
  const [counts, nextNames] = await Promise.all([
    sql`select
        count(*) filter (where status <> 'archived' and coalesce(blueprint->>'auto', '') <> 'true')::int as active,
        count(*) filter (where is_free and status <> 'archived' and coalesce(blueprint->>'auto', '') <> 'true')::int as free,
        count(*) filter (where coalesce(blueprint->>'auto', '') = 'true' and status <> 'archived')::int as quick,
        count(*) filter (where coalesce(blueprint->>'auto', '') <> 'true' and (status = 'draft' or (status = 'live' and live_from > now())))::int as pending,
        count(*) filter (where status = 'archived')::int as archived
      from tests where owner_id is null`,
    // The next name in the free-test pattern for each exam: "{EXAM} Free Test 30".
    sql`select e.code, coalesce(max(substring(t.name from 'Free Test ([0-9]+)$')::int), 0) + 1 as next
      from exams e left join tests t on t.exam_id = e.id and t.name ~ 'Free Test [0-9]+$'
      where e.code in ('CAT', 'MBA-CET', 'SNAP') group by e.code order by e.code`,
  ]);
  const n = counts[0] as Record<string, number>;
  const cur = courses.find(c => c.id === course);
  const link = (p: Partial<SP>) => '/admin/tests?' + new URLSearchParams(Object.entries({ exam: sp.exam, q: sp.q, course, view, ...p }).filter(([, v]) => v) as [string, string][]);
  const shown = exams.filter(e => ['CAT', 'MBA-CET', 'SNAP'].includes(e.code) || e.code === sp.exam);

  return (
    <>
      <Head title="Tests" sub="Mocks, sectionals, topic tests and free tests. Click a test to edit it.">
        <Link className="btn ghost" href={link({ upload: '1' })}>Upload tests (Excel or Word)</Link>
        <Link className="btn" href={link({ new: '1' })}>New test</Link>
      </Head>
      {sp.upload && (
        <UploadTests closeHref={link({})}
          exams={exams.map(e => ({ code: e.code, name: e.name, plus: e.plus, rules: e.rules, marking: e.marking, totalMinutes: e.totalMinutes, sections: e.sections.map(s => ({ code: s.code, name: s.name, questions: s.questions ?? 10, minutes: s.minutes, topics: s.topics })) }))}
          courses={courses.map(c => ({ id: c.id, name: c.name, exam: c.exam }))} nodes={nodes.map(n => ({ id: n.id, path: n.path, exam: n.exam }))} />
      )}
      {sp.new && (
        <Builder closeHref={link({})} pool={poolMap}
          exams={exams.map(e => ({ code: e.code, name: e.name, plus: e.plus, rules: e.rules, marking: e.marking, totalMinutes: e.totalMinutes, sections: e.sections.map(s => ({ code: s.code, name: s.name, questions: s.questions ?? 10, minutes: s.minutes, topics: s.topics })) }))}
          courses={courses.map(c => ({ id: c.id, name: c.name, exam: c.exam }))} nodes={nodes.map(n => ({ id: n.id, path: n.path, exam: n.exam }))} />
      )}
      <nav className="seg" aria-label="Show">
        {VIEWS.map(([id, l]) => <Link key={id} href={link({ view: id, page: '' })} aria-current={view === id}>{l} · {n[id || 'active']}</Link>)}
      </nav>
      <form className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
        {view && <input type="hidden" name="view" value={view} />}
        <div className="chips" role="group" aria-label="Exam">
          <Link className="chip" aria-pressed={!sp.exam} href={link({ exam: '', page: '' })}>All exams</Link>
          {shown.map(e => <Link key={e.code} className="chip" aria-pressed={sp.exam === e.code} href={link({ exam: e.code, page: '' })}>{e.name}</Link>)}
        </div>
        <select className="input" style={{ width: 'auto' }} name="course" defaultValue={course} aria-label="Course">
          <option value="">Any course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.name} · {c.tests}</option>)}
          <option value="none">Not in any course (and not free)</option>
        </select>
        {sp.exam && <input type="hidden" name="exam" value={sp.exam} />}
        <input className="input" style={{ flex: '1 1 200px', width: 'auto' }} name="q" defaultValue={sp.q} placeholder="Search by name or link ID" aria-label="Search tests" />
        <button className="btn ghost">Search</button>
      </form>
      {view === 'free' && (
        <div className="note">
          <b>Naming free tests:</b> <span className="mono">{'{Exam} Free Test {number}'}</span>, numbered in the order they open. Next names:{' '}
          {nextNames.map(x => <span key={x.code} className="mono" style={{ marginRight: 10 }}>{x.code} Free Test {String(x.next).padStart(2, '0')}</span>)}
          · Put them in the exam's <b>Free Tests</b> folder and tick <b>Free</b>. Schedule each one to open on its day.
        </div>
      )}
      {view === 'quick' && <div className="note">Made by the portal on days nobody uploaded a free test for an exam: 5 random questions, 10 minutes. It stops for an exam after its exam date. Nothing to do here.</div>}
      {cur && (
        <div className="card pad row" style={{ justifyContent: 'space-between', '--gap': '12px' } as React.CSSProperties}>
          <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
            <b style={{ fontSize: 17 }}>{cur.name}</b>
            <span className="note">{cur.exam ?? 'All exams'} · {cur.price_paise ? '₹' + (cur.price_paise / 100).toLocaleString('en-IN') : 'Free'} · {cur.students.toLocaleString('en-IN')} students · {cur.status === 'live' ? 'on sale' : 'draft (not on sale)'} · {cur.tests} tests</span>
          </div>
          <Link className="btn ghost sm" href="/admin/courses">Edit course</Link>
        </div>
      )}
      <div className="note">{total.toLocaleString('en-IN')} tests</div>
      <TestList appUrl={(process.env.APP_URL ?? '').replace(/\/$/, '')} tab={tab}
        courses={courses.map(c => ({ id: c.id, name: c.name, exam: c.exam }))} nodes={nodes.map(n => ({ id: n.id, path: n.path, exam: n.exam }))}
        rows={rows.map(t => ({
          id: t.id, slug: t.slug, name: t.name, type: t.type, typeLabel: TEST_TYPES[t.type] ?? t.type, exam: t.exam, q: t.q, minutes: t.duration_min, free: t.is_free,
          status: t.status === 'live' && t.live_from && new Date(t.live_from) > new Date() ? 'scheduled' : t.status,
          position: t.position ?? null, liveFrom: t.live_from ? new Date(t.live_from).toISOString() : '', windowEnd: t.window_end ? new Date(t.window_end).toISOString() : '',
          nodeId: t.node_id ?? '', solutions: t.solutions_visibility, ranking: t.ranking, views: t.views, started: t.started, attempts: t.attempts, courseIds: t.course_ids ?? [],
          added: new Date(t.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: '2-digit', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
        }))} />
      <div className="row" style={{ justifyContent: 'space-between' }}>
        {page > 1 ? <Link className="btn ghost sm" href={link({ page: String(page - 1) })}>← Newer</Link> : <span />}
        {total > page * PAGE && <Link className="btn ghost sm" href={link({ page: String(page + 1) })}>Older →</Link>}
      </div>
    </>
  );
}
