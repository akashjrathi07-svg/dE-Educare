import Link from 'next/link';
import type { freeSummary } from '@/lib/server/free';

type Item = Awaited<ReturnType<typeof freeSummary>>[number];

const NOTE: Record<string, string> = {
  'MBA-CET': 'New test every day · free till MBA-CET 2027',
  SNAP: 'Free till 31 Dec',
  CAT: 'Keep practising for CAT 2027',
};

/** Dashboard: one tile per exam with the student's next free test, a Start button and their progress. */
export function FreeTestsCard({ items, first }: { items: Item[]; first: string | null }) {
  if (!items.length) return null;
  const sorted = [...items].sort((a, b) => Number(b.code === first) - Number(a.code === first));
  return (
    <section className="stack" style={{ '--gap': '10px' } as React.CSSProperties} aria-labelledby="free-h">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
          <span className="eyebrow" style={{ color: 'var(--ok)' }}>Free for everyone</span>
          <h2 id="free-h" className="h3" style={{ margin: 0 }}>Take a free test today</h2>
        </div>
        <span className="muted" style={{ fontSize: 13 }}>+50 XP each · keeps your streak</span>
      </div>
      <div className="grid" style={{ '--min': '250px', '--gap': '12px' } as React.CSSProperties}>
        {sorted.map((e, i) => {
          const allDone = e.done >= e.open;
          return (
            <div key={e.code} className={'card stack' + (i === 0 ? ' free-tile-main' : '')} style={{ padding: 16, '--gap': '10px' } as React.CSSProperties}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b style={{ fontSize: 17 }}>{e.label}</b>
                <span className="tag ok">FREE</span>
              </div>
              <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
                <span style={{ fontWeight: 700 }}>{allDone ? 'All done. Retake any test' : e.next?.name ?? 'Free tests'}</span>
                <span className="muted" style={{ fontSize: 12 }}>{NOTE[e.code] ?? 'Free'}</span>
              </div>
              <div className="bar" aria-label={`${e.done} of ${e.open} done`} style={{ height: 6, borderRadius: 999, background: 'var(--line, #E2DED3)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: `${Math.round((e.done / e.open) * 100)}%`, background: 'var(--ok)' }} />
              </div>
              <span className="mono faint" style={{ fontSize: 11 }}>{e.done} of {e.open} done</span>
              <div className="row" style={{ gap: 8, marginTop: 'auto' }}>
                {e.next && !allDone && <Link href={`/test/${e.next.slug}`} className="btn md">Start free test</Link>}
                <Link href={`/tests?node=${e.free}`} className={'btn md ' + (e.next && !allDone ? 'ghost' : '')}>All {e.open} free tests</Link>
              </div>
              {e.quick && <Link href={`/tests?node=${e.quick}`} className="muted" style={{ fontSize: 12 }}>Quick 5-question practice →</Link>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
