import type { loadResult } from '@/lib/server/result-data';
import { fmt } from '@/lib/analysis';
import { RichText } from '@/components/rich-text';

type R = NonNullable<Awaited<ReturnType<typeof loadResult>>>;
const RES = { ok: 'Correct', bad: 'Incorrect', skip: 'Not attempted' } as const;
const signed = (m: number) => (m > 0 ? '+' + m : m < 0 ? '−' + Math.abs(m) : '0');

/**
 * Printable response sheet for one attempt: the student, the score summary, section by section, and every
 * question with the student's answer, the correct one, marks, time and the solution. Prints one student
 * per page set; the browser's "Save as PDF" makes the PDF.
 */
export function ResponseSheet({ r, student }: { r: R; student: { name: string | null; deId: string | null; phone?: string | null } }) {
  const { attempt: a, bundle: b, data, total, solutionsOpen } = r;
  const practice = b.test.type === 'practice';
  const tot = data.sections.reduce((x, s) => ({ c: x.c + s.c, w: x.w + s.w, skip: x.skip + s.skip, n: x.n + s.n }), { c: 0, w: 0, skip: 0, n: 0 });
  const summary: [string, string][] = [
    ['Score', `${Number(a.score)} / ${Number(a.max_score)}`],
    ...(practice ? [] : [[a.percentile_estimated ? 'Est. percentile' : 'Percentile', a.percentile == null ? '—' : Number(a.percentile).toFixed(1)] as [string, string]]),
    ...(practice || a.rank == null ? [] : [['Rank', `${a.rank} of ${total}`] as [string, string]]),
    ['Accuracy', `${a.accuracy ?? 0}%`],
    ['Correct · incorrect · not attempted', `${tot.c} · ${tot.w} · ${tot.skip}`],
    ['Time taken', fmt(a.time_sec ?? 0)],
  ];
  const seenSets = new Set<string>();
  return (
    <article className="sheet">
      <header className="sheet-head">
        <div>
          <div className="sheet-brand">DE Educare · Response sheet</div>
          <h1>{a.test_name}</h1>
          <div className="sheet-meta">
            {student.name ?? 'Student'}{student.deId ? ` · ${student.deId}` : ''}{student.phone ? ` · ${student.phone}` : ''}
            {' · '}{new Date(a.submitted_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}
          </div>
        </div>
      </header>
      <dl className="sheet-summary">
        {summary.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <table className="sheet-table">
        <thead><tr><th>Section</th><th>Score</th><th>Correct</th><th>Incorrect</th><th>Not attempted</th><th>Accuracy</th><th>Time</th></tr></thead>
        <tbody>
          {data.sections.map(s => <tr key={s.sectionId}><td>{s.name}</td><td>{s.score}</td><td>{s.c}</td><td>{s.w}</td><td>{s.skip}</td><td>{s.acc}%</td><td>{fmt(s.you)}</td></tr>)}
        </tbody>
      </table>
      {!solutionsOpen && <p className="sheet-note">Correct answers and solutions appear here after the test window closes.</p>}

      {data.timeRows.map(q => {
        const showSet = !!q.setText && !seenSets.has(q.setText);
        if (q.setText) seenSets.add(q.setText);
        return (
          <section key={q.n} className="sheet-q">
            {showSet && <div className="sheet-set"><b>Passage / data for the next questions</b><RichText className="pre" text={q.setText} /></div>}
            <div className="sheet-qhead">
              <b>Q{q.n}</b><span>{q.section} · {q.topic} · {q.difficulty}</span>
              <span className={'sheet-res ' + q.result}>{RES[q.result]} · {signed(q.marks)} · {fmt(q.you)}</span>
            </div>
            <RichText className="pre sheet-text" text={q.text} />
            {q.type === 'TITA' ? (
              <div className="sheet-opts">
                <div className={'sheet-opt' + (q.result === 'ok' ? ' right' : q.answer ? ' wrong' : '')}><span>Your answer</span><span>{q.answer ?? '—'}</span></div>
                {q.correct != null && <div className="sheet-opt right"><span>Correct answer</span><span>{q.correct}</span></div>}
              </div>
            ) : (
              <div className={'sheet-opts' + (q.options.every(o => o.text.length <= 40 && !o.text.includes('[[img:')) ? ' two' : '')}>
                {q.options.map(o => {
                  const right = q.correct != null && q.correct.split('|').includes(o.key);
                  const mine = !!q.answer && q.answer.split('|').includes(o.key);
                  return (
                    <div key={o.key} className={'sheet-opt' + (right ? ' right' : mine ? ' wrong' : '')}>
                      <span className="sheet-k">{o.key}</span><RichText className="pre" style={{ flex: 1 }} text={o.text} />
                      {(right || mine) && <span className="sheet-tag">{right && mine ? '✓ Yours · correct' : right ? '✓ Correct' : '✗ Yours'}</span>}
                    </div>
                  );
                })}
              </div>
            )}
            {solutionsOpen && q.solution && <div className="sheet-sol"><b>Solution</b><RichText className="pre" text={q.solution} /></div>}
          </section>
        );
      })}
      <footer className="sheet-foot">DE Educare · portal.deeducare.com · Generated {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</footer>
    </article>
  );
}
