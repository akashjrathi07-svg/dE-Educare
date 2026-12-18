import Link from 'next/link';
import { requireStaff } from '@/lib/server/auth';
import { sql } from '@/lib/server/db';
import { HK_ROUNDS, HK_SOURCES, hkLink, hkSettings } from '@/lib/server/hackathon';
import { Head } from '../ui';
import { readHkFilters, hkRows, scoreText } from './query';
import { AddCollege, CollegeRow, FollowUp, GroupLink, MoveCollege, Settings } from './hackathon-client';

export const metadata = { title: 'CET Hackathon' };

const TABS = [['reg', 'Registrations'], ['colleges', 'Colleges & QR'], ['report', 'College report'], ['setup', 'Set-up']] as const;
const day = (d: Date) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** MBA-CET Hackathon 2027: sign-ups from deeducare.com/mba-cet-hackathon, partner colleges with their QR, and results by college. */
export default async function Hackathon({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff('hackathon');
  const sp = await searchParams;
  const tab = TABS.some(t => t[0] === sp.tab) ? sp.tab! : 'reg';
  const f = readHkFilters(sp);
  const [colleges, [tot], settings] = await Promise.all([
    sql`select c.*, (select count(*)::int from hk_registrations r where r.college_code = c.code) as regs from hk_colleges c order by c.active desc, c.name`,
    sql`select count(*)::int as all, count(*) filter (where college_code is null)::int as others, count(*) filter (where group_at is null)::int as nogroup,
        count(*) filter (where created_at >= (now() at time zone 'Asia/Kolkata')::date at time zone 'Asia/Kolkata')::int as today from hk_registrations`,
    hkSettings(),
  ]);
  const qs = (o: Record<string, string>) => '?' + new URLSearchParams(Object.fromEntries(Object.entries({ tab, ...f, ...o }).filter(([, v]) => v))).toString();
  const exportQs = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();

  return (
    <>
      <Head title="MBA-CET Hackathon 2027" sub={`${tot.all} registered · ${tot.today} today · ${tot.nogroup} not in the group yet · ${tot.others} under “Others” · new sign-ups join at Level ${settings.level}`}>
        <a className="btn ghost" href="https://deeducare.com/mba-cet-hackathon/" target="_blank" rel="noreferrer">Open the page ↗</a>
        <a className="btn" href={`/admin/hackathon/export?${exportQs}`}>⬇ Excel</a>
      </Head>
      <nav className="seg" aria-label="Hackathon">
        {TABS.map(([id, l]) => <Link key={id} href={`/admin/hackathon?tab=${id}`} aria-current={tab === id}>{l}</Link>)}
      </nav>

      {tab === 'reg' && <Registrations f={f} colleges={colleges.map(c => ({ code: c.code, name: c.name }))} qs={qs} />}

      {tab === 'colleges' && (
        <>
          <AddCollege taken={colleges.map(c => c.code)} />
          <div className="note">Each college gets its own link and QR. Students who scan it land on the hackathon page with their college filled in. <b>Poster</b> is an A4 with the QR, college name, code and round date, ready to print or send on WhatsApp.</div>
          {colleges.length === 0 && <div className="card empty">No colleges yet. Add the first one above; its QR is ready straight away.</div>}
          <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            {colleges.map(c => (
              <CollegeRow key={c.code} c={{ code: c.code, name: c.name, city: c.city ?? '', roundAt: c.round_at ? new Date(c.round_at).toISOString() : '', contact: c.contact ?? '', active: c.active, regs: c.regs, link: hkLink(c.code) }} />
            ))}
          </div>
        </>
      )}

      {tab === 'report' && <Report tests={settings.tests} />}

      {tab === 'setup' && <GroupLink value={(await sql`select value from app_settings where key = 'hk_group'`)[0]?.value ?? ''} />}
      {tab === 'setup' && (
        <Settings level={settings.level} tests={settings.tests}
          options={(await sql`select t.id, t.name as title, t.status, coalesce(x.code, '') as exam from tests t join exams x on x.id = t.exam_id
            where t.type = 'full_mock' order by (x.code = 'MBA-CET') desc nulls last, t.created_at desc limit 300`).map(t => ({ id: t.id, label: `${t.exam ? t.exam + ' · ' : ''}${t.title}${t.status !== 'live' ? ' (not live)' : ''}` }))} />
      )}
    </>
  );
}

async function Registrations({ f, colleges, qs }: { f: ReturnType<typeof readHkFilters>; colleges: { code: string; name: string }[]; qs: (o: Record<string, string>) => string }) {
  const { rows, rounds } = await hkRows(f, 300);
  const label = Object.fromEntries(HK_ROUNDS);
  return (
    <>
      <form className="card" style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, alignItems: 'end' }}>
        <input type="hidden" name="tab" value="reg" />
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Search
          <input className="input" name="q" defaultValue={f.q} placeholder="Name, mobile or college" /></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>College
          <select className="input" name="college" defaultValue={f.college}>
            <option value="">All colleges</option><option value="others">Others (not a partner yet)</option>
            {colleges.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Joined at
          <select className="input" name="level" defaultValue={f.level}><option value="">Any level</option><option value="1">Level 1</option><option value="2">Level 2</option><option value="3">Level 3</option></select></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Came from
          <select className="input" name="source" defaultValue={f.source}><option value="">Anywhere</option>{Object.entries(HK_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Follow-up
          <select className="input" name="follow" defaultValue={f.follow}><option value="">Everyone</option><option value="new">Not contacted yet</option><option value="contacted">Contacted, not in group</option><option value="nogroup">Not in group yet</option><option value="group">Added to group</option></select></label>
        <label className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>Portal login
          <select className="input" name="portal" defaultValue={f.portal}><option value="">Everyone</option><option value="yes">Has logged in</option><option value="no">Not logged in yet</option></select></label>
        <button className="btn chip md">Apply</button>
      </form>
      <div className="muted" style={{ fontSize: 13 }}>{rows.length === 300 ? 'Showing the latest 300; the Excel has them all.' : `${rows.length} shown`} · Scores appear once the mocks are picked under Set-up.</div>
      {rows.length === 0 && <div className="card empty">No registrations here yet.</div>}
      <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
        {rows.map(r => (
          <div key={r.id} className="card" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, alignItems: 'center' }}>
            <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
              {r.user_id ? <Link href={`/admin/students?open=${r.user_id}`} style={{ fontWeight: 800 }}>{r.name}</Link> : <b>{r.name}</b>}
              <a href={`tel:${r.phone}`} className="mono muted" style={{ fontSize: 12 }}>{r.phone}</a>
              <span className="muted" style={{ fontSize: 12 }}>{r.email}</span>
            </div>
            <div className="stack" style={{ '--gap': '2px', fontSize: 13 } as React.CSSProperties}>
              <b>{r.college_name}</b>
              <span className="muted">{r.college_code ?? 'Others'} · {[r.degree, r.year].filter(Boolean).join(', ')}</span>
              {!r.college_code && <MoveCollege id={r.id} colleges={colleges} />}
            </div>
            <div className="stack" style={{ '--gap': '2px', fontSize: 13 } as React.CSSProperties}>
              <span>Level {r.level_joined} · {HK_SOURCES[r.source] ?? r.source}{r.ref ? ` · by ${r.ref}` : ''}</span>
              <span className="muted">{day(r.created_at)} · {r.on_portal ? 'Logged in to portal' : 'Not logged in yet'}</span>
            </div>
            <div className="stack" style={{ '--gap': '2px', fontSize: 12 } as React.CSSProperties}>
              {rounds.length === 0 ? <span className="muted">No mocks picked yet</span> : rounds.map(([k]) => <span key={k}>{label[k].replace(/^Level \d · /, '')}: <b>{scoreText(r[k]) || '—'}</b></span>)}
            </div>
            <FollowUp id={r.id} phone={r.phone} name={r.name} contacted={!!r.contacted_at} group={!!r.group_at} notes={r.notes ?? ''} />
          </div>
        ))}
      </div>
    </>
  );
}

/** Per college: sign-ups, how many took each mock, and the topper of each. */
async function Report({ tests }: { tests: Partial<Record<string, string>> }) {
  const rounds = HK_ROUNDS.filter(([k]) => tests[k]);
  if (!rounds.length) return <div className="card empty">Pick the hackathon mocks under <Link href="/admin/hackathon?tab=setup">Set-up</Link> to see who took each round and the toppers.</div>;
  const ids = rounds.map(([k]) => tests[k]!);
  const rows = await sql`
    with a as (
      select r.college_code, coalesce(r.college_code, 'Others') as code, r.college_name, r.name, a.test_id, a.score, a.percentile,
        row_number() over (partition by coalesce(r.college_code, 'Others'), a.test_id order by a.score desc nulls last, a.submitted_at) as pos
      from hk_registrations r join users u on u.phone = r.phone
      join attempts a on a.user_id = u.id and a.status = 'submitted' and a.test_id = any(${ids}::uuid[]))
    select c.code, c.name, (select count(*)::int from hk_registrations r where coalesce(r.college_code, 'Others') = c.code) as regs,
      coalesce((select json_object_agg(t.test_id, json_build_object('took', t.took, 'top', t.top, 'score', t.score)) from (
        select a.test_id, count(*)::int as took, max(a.name) filter (where a.pos = 1) as top, max(a.score) as score from a where a.code = c.code group by a.test_id) t), '{}') as per
    from (select code, name from hk_colleges union all select 'Others', 'Others (not partner colleges)') c
    order by regs desc`;
  const label = Object.fromEntries(HK_ROUNDS);
  return (
    <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
      <table className="sheet-table" style={{ fontSize: 13, margin: 0 }}>
        <thead><tr><th>College</th><th>Registered</th>{rounds.map(([k]) => <th key={k}>{label[k].replace(/^Level \d · /, '')}<br /><span className="muted" style={{ fontWeight: 400 }}>took · topper</span></th>)}</tr></thead>
        <tbody>
          {rows.filter(r => r.regs).map(r => (
            <tr key={r.code}>
              <td><b>{r.name}</b><br /><span className="muted mono" style={{ fontSize: 12 }}>{r.code}</span></td>
              <td>{r.regs}</td>
              {rounds.map(([k]) => { const p = r.per[tests[k]!]; return <td key={k}>{p ? <>{p.took} · {p.top} ({p.score})</> : '—'}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
