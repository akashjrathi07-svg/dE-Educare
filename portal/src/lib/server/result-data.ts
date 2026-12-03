import 'server-only';
import { sql } from './db';
import { attemptReport } from './attempts';
import { analyse, type AnalysedQuestion } from '../analysis';
import { PEER_STATS_MIN_ATTEMPTS } from '../exam-logic';

/**
 * Everything the result page and the response sheet show for one attempt: the attempt, the test, every
 * question analysed, and how many attempts the test has. Null if the viewer may not see it.
 * Correct answers and solutions are blanked until solutions open (staff always see them).
 */
export async function loadResult(attemptId: string, viewerId: string, staff: boolean) {
  const r = await attemptReport(attemptId, viewerId, staff);
  if (!r) return null;
  const { attempt: a, bundle: b, answers, stats, histMap, solutionsOpen } = r;
  const [topicNodes, [{ total }]] = await Promise.all([
    sql`select name, id from catalog_nodes where exam_id = ${b.test.exam_id} and id like '%tp-%' and not exists (select 1 from catalog_nodes c where c.parent_id = catalog_nodes.id)`,
    sql`select count(*)::int as total from attempts where test_id = ${a.test_id} and status = 'submitted'`,
  ]);
  const nodeOf = new Map(topicNodes.map(n => [n.name, n.id]));
  const sectionNames = new Map(b.sections.map(s => [s.id, s.name]));
  const qs: AnalysedQuestion[] = b.questions.map((q, i) => {
    const ans = answers.get(q.id);
    const st = stats.get(q.id);
    const peer = st && st.attempts >= PEER_STATS_MIN_ATTEMPTS ? { avg: Number(st.avg_time_sec), topper: st.topper_time_sec != null ? Number(st.topper_time_sec) : null, acc: Math.round(Number(st.peer_accuracy_pct)) } : null;
    return {
      n: i + 1, questionId: q.id, sectionId: q.test_section_id, section: sectionNames.get(q.test_section_id) ?? '', topic: q.topic ?? 'General', topicNode: nodeOf.get(q.topic) ?? null,
      difficulty: q.difficulty, type: q.type, text: q.text, setText: q.set_text, options: q.options, correct: q.correct,
      answer: ans?.answer ?? null, result: ans?.is_correct === true ? 'ok' : ans?.is_correct === false ? 'bad' : 'skip', marks: Number(ans?.marks ?? 0),
      time: ans?.time_spent_sec ?? 0, ideal: q.ideal_time_sec, peer, solution: q.solution_text, video: q.solution_video_url, topicHistory: histMap.get(q.topic) ?? null,
    };
  });
  const data = analyse(qs);
  if (!solutionsOpen) for (const row of data.timeRows) { row.solution = null; row.video = null; row.correct = null; row.right = 'Shown after the test window closes'; }
  return { ...r, data, total: total as number };
}
