import Link from 'next/link';
import { requireUser } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { HK_ROUNDS, hkColleges, hkForUser } from '@/lib/server/hackathon';
import { JoinForm } from './join-form';

export const metadata = { title: 'MBA-CET Hackathon' };

const LEVELS = [
  { n: 1, name: 'College level', when: 'Sunday 17 or Monday 18 January 2027 (tentative). Day and time confirmed on WhatsApp', prize: 'College topper: free CET mentorship' },
  { n: 2, name: 'Mega level', when: 'Before CET Attempt 1', prize: 'Top candidate: workshops for Attempt 1 · All: free test series & study material' },
  { n: 3, name: 'All-India level', when: 'Two Sundays after Attempt 1', prize: 'Top candidates: personalised workshops & lectures · All: free test series & material' },
];
const ROUND_LEVEL: Record<string, number> = { r1: 1, r2: 2, r3: 3, r4: 3 };
const when = (d: Date | null) => d ? new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : null;

/** The student's MBA-CET Hackathon: registration, the four mocks (start / result), levels and prizes, and the group link. */
export default async function HackathonPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const u = await requireUser('/hackathon');
  const sp = await searchParams;
  const { reg, level, tests, group } = await hkForUser(u.phone);
  const ids = HK_ROUNDS.map(([k]) => tests[k]).filter(Boolean) as string[];
  const [rows, attempts, colleges] = await Promise.all([
    ids.length ? sql`select id, slug, name, status, live_from, window_end, duration_min from tests where id = any(${ids})` : [],
    ids.length ? sql`select distinct on (test_id) id, test_id, status, score, max_score, percentile from attempts where user_id = ${u.id} and test_id = any(${ids}) order by test_id, (status = 'submitted') desc, started_at desc` : [],
    reg ? [] : hkColleges(),
  ]);
  const byId = new Map(rows.map(r => [r.id, r]));
  const att = new Map(attempts.map(a => [a.test_id, a]));
  const first = (u.name ?? '').split(' ')[0];

  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      <div className="card" style={{ padding: 22, background: 'linear-gradient(135deg,#15296A,#1F3A8A 60%,#2C3FA8)', color: '#fff', border: 0 }}>
        <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="eyebrow" style={{ color: '#FFC44D' }}>DE EDUCARE · FREE CONTEST</span>
          <h1 style={{ margin: 0, font: '800 30px/1.1 var(--sans)', color: '#fff' }}>MBA-CET Hackathon 2027</h1>
          {reg ? (
            <span style={{ color: '#E3E8F7' }}>
              {sp.welcome ? `Welcome${first ? ', ' + first : ''}! ` : ''}You're registered from <b style={{ color: '#fff' }}>{reg.college_name}</b>
              {reg.college_code ? <> · <span className="mono">{reg.college_code}</span></> : null} · joined at Level {reg.level_joined}
            </span>
          ) : <span style={{ color: '#E3E8F7' }}>3 levels · 4 full CET-pattern mocks (150 Qs · 120 min) · free mentorship, test series, workshops and scholarships*</span>}
          <div className="row" style={{ gap: 8, marginTop: 6 }}>
            {reg && group && <a className="btn" style={{ background: '#1F9D55', color: '#fff' }} href={group} target="_blank" rel="noreferrer">Join the hackathon WhatsApp group</a>}
            <a className="btn ghost" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.4)' }} href="https://deeducare.com/mba-cet-hackathon/" target="_blank" rel="noreferrer">Full details ↗</a>
          </div>
        </div>
      </div>

      {sp.welcome && reg && (
        <div className="note">Your DE Educare account is ready and you're signed in on this device for 3 days. After that, sign in with your mobile number and the OTP we send you. Your mocks and results stay in this account.</div>
      )}

      {!reg && <JoinForm colleges={colleges.map(c => ({ code: c.code, name: c.name, city: c.city }))} needEmail={!u.email} />}

      <section className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        <h2 className="h3" style={{ margin: 0 }}>Your hackathon mocks</h2>
        <div className="grid" style={{ '--min': '240px', '--gap': '12px' } as React.CSSProperties}>
          {HK_ROUNDS.map(([k, label]) => {
            const t = tests[k] ? byId.get(tests[k]!) : null;
            const a = t ? att.get(t.id) : null;
            const open = t && t.status === 'live' && (!t.live_from || new Date(t.live_from) <= new Date());
            return (
              <div key={k} className="card stack" style={{ padding: 16, '--gap': '8px' } as React.CSSProperties}>
                <span className="eyebrow">{label.split(' · ')[0]}</span>
                <b>{label.split(' · ')[1]}</b>
                {!t ? <span className="muted" style={{ fontSize: 13 }}>Date to be announced. We'll message you on WhatsApp.</span>
                  : a?.status === 'submitted' ? (
                    <>
                      <span style={{ fontSize: 14 }}>Score <b>{Number(a.score)}/{Number(a.max_score)}</b>{a.percentile != null ? ` · ${Number(a.percentile)} %ile` : ''}</span>
                      <Link className="btn chip sm" href={`/results/${a.id}`}>See result & analysis</Link>
                    </>
                  ) : !reg ? <span className="muted" style={{ fontSize: 13 }}>Register above to take this mock free.</span>
                  : open ? <Link className="btn sm" href={`/test/${t.slug}`}>{a ? 'Continue mock' : 'Start mock'} · {t.duration_min} min</Link>
                  : <span className="muted" style={{ fontSize: 13 }}>{t.live_from ? `Opens ${when(t.live_from)}` : 'Opens soon'}</span>}
                {ROUND_LEVEL[k] === level && !a && <span className="tag ok" style={{ alignSelf: 'flex-start' }}>Current level</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        <h2 className="h3" style={{ margin: 0 }}>Levels and prizes</h2>
        <div className="grid" style={{ '--min': '240px', '--gap': '12px' } as React.CSSProperties}>
          {LEVELS.map(l => (
            <div key={l.n} className="card stack" style={{ padding: 16, '--gap': '6px', borderColor: l.n === level ? 'var(--brand, #1F3A8A)' : undefined } as React.CSSProperties}>
              <span className="eyebrow">Level {l.n}{l.n === level ? ' · now open' : ''}</span>
              <b>{l.name}</b>
              <span className="muted" style={{ fontSize: 13 }}>{l.when}</span>
              <span style={{ fontSize: 13 }}>🏆 {l.prize}</span>
            </div>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 12 }}>*Scholarship: De Educare covers the MBA education cost for a limited number of students who convert a top-3 college through CET. Terms apply.</span>
      </section>

      <div className="card row" style={{ padding: 16, justifyContent: 'space-between', gap: 12 }}>
        <span>Practise before the hackathon with the CET test series and today’s free test.</span>
        <div className="row" style={{ gap: 8 }}><Link className="btn chip sm" href="/tests">All tests</Link><Link className="btn sm" href="/daily">Free daily test</Link></div>
      </div>
    </div>
  );
}
