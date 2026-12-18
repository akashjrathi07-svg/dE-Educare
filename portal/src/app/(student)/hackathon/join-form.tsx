'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { joinHackathon } from './actions';

const DEGREES = ['BCom', 'BMS', 'BBA', 'BAF', 'BBI', 'BSc', 'BA', 'BE / BTech', 'Other'];
const YEARS = ['Final year (TY)', 'Second year', 'Passed out'];

/** One-step registration for a signed-in student who has not joined yet. */
export function JoinForm({ colleges, needEmail }: { colleges: { code: string; name: string; city: string | null }[]; needEmail: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState(colleges.length ? '' : 'other');
  const [v, setV] = useState({ other: '', degree: '', year: '', email: '' });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = colleges.find(x => x.code === code);
    start(async () => {
      const r = await joinHackathon({ college_code: c?.code ?? '', college_name: c?.name ?? v.other, degree: v.degree, year: v.year, email: v.email });
      setMsg(r.message);
      if (r.ok) router.refresh();
    });
  };
  const box = { '--gap': '4px', fontSize: 13 } as React.CSSProperties;
  return (
    <form className="card" onSubmit={submit} style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, alignItems: 'end' }}>
      <b style={{ gridColumn: '1 / -1' }}>Register free in one step</b>
      <label className="stack" style={box}>College
        <select className="input" value={code} onChange={e => setCode(e.target.value)} required>
          <option value="" disabled>Choose your college</option>
          {colleges.map(c => <option key={c.code} value={c.code}>{c.name}{c.city ? ` · ${c.city}` : ''}</option>)}
          <option value="other">Others – my college is not listed</option>
        </select></label>
      {code === 'other' && <label className="stack" style={box}>Your college name<input className="input" value={v.other} onChange={e => setV({ ...v, other: e.target.value })} required minLength={3} maxLength={160} /></label>}
      <label className="stack" style={box}>Degree<select className="input" value={v.degree} onChange={e => setV({ ...v, degree: e.target.value })} required><option value="">Choose</option>{DEGREES.map(d => <option key={d}>{d}</option>)}</select></label>
      <label className="stack" style={box}>Year<select className="input" value={v.year} onChange={e => setV({ ...v, year: e.target.value })} required><option value="">Choose</option>{YEARS.map(d => <option key={d}>{d}</option>)}</select></label>
      {needEmail && <label className="stack" style={box}>Email<input className="input" type="email" value={v.email} onChange={e => setV({ ...v, email: e.target.value })} required /></label>}
      <button className="btn" disabled={busy}>{busy ? 'Registering…' : 'Register free'}</button>
      {msg && <span style={{ gridColumn: '1 / -1', fontSize: 13 }} role="status">{msg}</span>}
    </form>
  );
}
