import { sql, testOrder } from '@/lib/server/db';
import { corsHeaders } from '@/lib/server/cors';
import { FREE_EXAMS, quickAllowed, uploadedFree } from '@/lib/server/free';

/**
 * Free tests for the website. `tests`: free mocks and sectionals plus the newest Free Tests the team uploaded
 * (kind "free"); `daily`: exams with a "today's free test" link; `quick`: exams that still get Quick Practice.
 */
export async function GET(req: Request) {
  const [rows, uploads, counts, quick] = await Promise.all([
    sql`
      select t.slug, t.name, t.type, t.duration_min, e.code as exam,
        (select count(*)::int from test_questions q where q.test_id = t.id) as questions
      from tests t join exams e on e.id = t.exam_id
      where t.type <> 'daily' and ${uploadedFree()}
      order by e.sort, ${testOrder()}
      limit 200`,
    // The 6 newest uploaded free tests per exam.
    sql`
      select * from (
        select t.slug, t.name, t.type, t.duration_min, e.code as exam,
          (select count(*)::int from test_questions q where q.test_id = t.id) as questions,
          row_number() over (partition by e.code order by coalesce(t.live_from, t.created_at) desc, t.name desc) as n
        from tests t join exams e on e.id = t.exam_id
        where t.type = 'daily' and t.node_id = any(${FREE_EXAMS.map(f => f.free)}) and ${uploadedFree()}) x
      where n <= 6`,
    sql`select e.code, count(*)::int as n from tests t join exams e on e.id = t.exam_id
        where t.type = 'daily' and t.node_id = any(${FREE_EXAMS.map(f => f.free)}) and ${uploadedFree()} group by e.code`,
    Promise.all(FREE_EXAMS.map(async f => ((await quickAllowed(f.code)) ? f.code : null))),
  ]);
  const map = (r: Record<string, unknown>, kind: string) => ({ slug: r.slug, name: r.name, type: r.type, exam: r.exam, minutes: r.duration_min, questions: r.questions, kind });
  const tests = [...uploads.map(r => map(r, 'free')), ...rows.map(r => map(r, 'test'))];
  const total = Object.fromEntries(counts.map(c => [c.code, c.n]));
  return Response.json({
    tests,
    daily: FREE_EXAMS.filter(f => total[f.code] || quick.includes(f.code)).map(f => f.code),
    quick: quick.filter(Boolean),
    total,
  }, { headers: { ...corsHeaders(req), 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}
