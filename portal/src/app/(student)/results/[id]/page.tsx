import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/server/auth';
import { loadResult } from '@/lib/server/result-data';
import { mentorCanSeeAttempt } from '@/lib/server/mentor';
import { fmt } from '@/lib/analysis';
import { ResultTabs } from './result-tabs';
import { QuestionReview } from './question-review';
import { analysisCost } from '@/lib/economy';
import { GuruButton, AiAnalysis } from './result-client';
import { PixelEvent } from '@/components/analytics';

export const metadata = { title: 'Result and analysis' };

export default async function Result({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requireUser(`/results/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  // Staff see every result; a mentor sees the results of students in their own batches.
  const staff = ['admin', 'faculty', 'content', 'support'].includes(u.role) || (u.role === 'mentor' && await mentorCanSeeAttempt(u.id, id));
  const r = await loadResult(id, u.id, staff);
  if (!r) notFound();
  const { attempt: a, bundle: b, solutionsOpen, data, total } = r;

  const practice = b.test.type === 'practice';
  const hero = [
    { k: 'Score', v: String(Number(a.score)), u: '/ ' + Number(a.max_score) },
    ...(practice ? [] : [{ k: a.percentile_estimated ? 'Est. percentile' : 'Percentile', v: Number(a.percentile).toFixed(1), u: '%ile' }]),
    { k: 'Accuracy', v: a.accuracy + '%', u: '' },
    { k: 'Attempted', v: String(a.correct + a.wrong), u: '/ ' + b.questions.length },
    ...(practice ? [] : [{ k: 'Rank', v: a.rank == null ? '—' : '#' + a.rank, u: a.rank == null ? 'not ranked' : 'of ' + total }]),
    { k: 'Time', v: fmt(a.time_sec ?? 0), u: '' },
  ];
  const weakest = [...data.sections].sort((x, y) => x.acc - y.acc)[0];

  return (
    <>
      {a.user_id === u.id && <PixelEvent name="SubmitTest" onceId={id} params={{ content_name: b.test.name, test_type: b.test.type }} />}
      <div className="head">
        <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
          <div className="kicker">{a.test_name} · {new Date(a.submitted_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</div>
          <h1 className="h1">Result and analysis</h1>
        </div>
        <div className="row">
          <Link href={`/sheet/${id}`} className="btn ghost">Response sheet (PDF)</Link>
          <GuruButton text={`Analyse my ${a.test_name} result: ${Number(a.percentile).toFixed(1)} %ile, ${weakest?.name ?? 'one section'} was weakest at ${weakest?.acc ?? 0}% accuracy. What should I fix first?`} label="Ask Guru to analyse" />
        </div>
      </div>

      <div className="hero res-hero">
        {hero.map(h => <div key={h.k} className="stack" style={{ '--gap': '6px' } as React.CSSProperties}><div className="k">{h.k}</div><div className="v">{h.v}{h.u && <small> {h.u}</small>}</div></div>)}
      </div>
      {a.percentile_estimated && !practice && <p className="note" style={{ marginTop: -12 }}>Percentile is estimated from recent score trends until 200 students have taken this test. Rank is among {total} attempt{total === 1 ? '' : 's'} so far.</p>}

      <QuestionReview rows={data.timeRows} solutionsOpen={solutionsOpen} peersReady={data.peersReady} />

      <div className="ai-box">
        <span className="orb" />
        <div className="stack" style={{ flex: 1, minWidth: 240, '--gap': '3px' } as React.CSSProperties}>
          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--priInk)' }}>Guru’s take</span>
          <span style={{ fontSize: 14, lineHeight: 1.55, fontWeight: 600 }}>{data.guruTake}</span>
        </div>
        <GuruButton text={`Build me a 7-day fix plan after ${a.test_name}. ${data.guruTake}`} label="Build my fix plan" soft />
      </div>
      <AiAnalysis attemptId={id} text={a.ai_analysis} cost={analysisCost(b.test.type)} />

      <ResultTabs data={data} solutionsOpen={solutionsOpen} percentile={b.test.type === 'practice' ? Math.round((100 * a.correct) / Math.max(1, b.questions.length)) : Number(a.percentile)} practice={b.test.type === 'practice'} />
    </>
  );
}
