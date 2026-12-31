'use client';
import { useState } from 'react';
import { useAction, useToast } from '../ui';
import { saveCollege, saveGroupLink, saveHkSettings, setCollegeActive, setFollowUp, setStudentCollege } from './actions';

const ROUNDS = [['r1', 'Level 1 · College round'], ['r2', 'Level 2 · Mega mock'], ['r3', 'Level 3 · All-India mock 1'], ['r4', 'Level 3 · All-India mock 2']] as const;

/** HK- plus the first letters of the name's main words: "Bhavans College Andheri" → HK-BCA. */
function suggestCode(name: string, taken: string[]) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !['OF', 'AND', 'THE', '&'].includes(w));
  const base = 'HK-' + (words.length > 1 ? words.map(w => w[0]).join('').slice(0, 5) : (words[0] ?? '').slice(0, 4));
  if (base.length < 5) return '';
  let code = base, n = 2;
  while (taken.includes(code)) code = base + n++;
  return code;
}

type CollegeForm = { code: string; name: string; city: string; roundAt: string; contact: string };

function CollegeFields({ v, set, codeLocked }: { v: CollegeForm; set: (v: CollegeForm) => void; codeLocked?: boolean }) {
  const box = { '--gap': '4px', fontSize: 13 } as React.CSSProperties;
  return (
    <>
      <label className="stack" style={box}>College name<input className="input" value={v.name} onChange={e => set({ ...v, name: e.target.value })} placeholder="e.g. Bhavans College, Andheri" /></label>
      <label className="stack" style={box}>Code<input className="input mono" value={v.code} disabled={codeLocked} onChange={e => set({ ...v, code: e.target.value.toUpperCase() })} placeholder="HK-BCA" /></label>
      <label className="stack" style={box}>City<input className="input" value={v.city} onChange={e => set({ ...v, city: e.target.value })} placeholder="Mumbai" /></label>
      <label className="stack" style={box}>College round<input className="input" type="datetime-local" value={v.roundAt} onChange={e => set({ ...v, roundAt: e.target.value })} /></label>
      <label className="stack" style={box}>Coordinator / TPO<input className="input" value={v.contact} onChange={e => set({ ...v, contact: e.target.value })} placeholder="Name and mobile" /></label>
    </>
  );
}

export function AddCollege({ taken }: { taken: string[] }) {
  const { busy, run } = useAction();
  const empty = { code: '', name: '', city: '', roundAt: '', contact: '' };
  const [v, setV] = useState<CollegeForm>(empty);
  const [auto, setAuto] = useState(true);
  const set = (n: CollegeForm) => {
    if (n.code !== v.code) setAuto(false);
    setV(auto && n.code === v.code ? { ...n, code: suggestCode(n.name, taken) } : n);
  };
  return (
    <form className="card" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}
      onSubmit={e => { e.preventDefault(); run(() => saveCollege(v, true), r => { if (r.ok) { setV(empty); setAuto(true); } }); }}>
      <CollegeFields v={v} set={set} />
      <button className="btn" disabled={busy || !v.name || !v.code}>{busy ? 'Adding…' : 'Add college'}</button>
    </form>
  );
}

/** Downloads the poster as a PNG (draws the SVG on a canvas), so it can be sent on WhatsApp. */
async function posterPng(code: string) {
  const svg = await (await fetch(`/admin/hackathon/qr/${encodeURIComponent(code)}?f=poster`)).text();
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 1240; c.height = 1754;
  c.getContext('2d')!.drawImage(img, 0, 0);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `${code}-poster.png`;
  a.click();
}

export function CollegeRow({ c }: { c: CollegeForm & { active: boolean; regs: number; link: string } }) {
  const { busy, run } = useAction();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const local = c.roundAt ? new Date(new Date(c.roundAt).getTime() + 330 * 60000).toISOString().slice(0, 16) : '';
  const [v, setV] = useState<CollegeForm>({ ...c, roundAt: local });
  const qr = (f: string) => `/admin/hackathon/qr/${encodeURIComponent(c.code)}?f=${f}`;
  const when = c.roundAt ? new Date(c.roundAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : 'Date not fixed';
  return (
    <div className="card" style={{ padding: 14, opacity: c.active ? 1 : 0.6 }}>
      {edit ? (
        <form style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}
          onSubmit={e => { e.preventDefault(); run(() => saveCollege(v, false), r => r.ok && setEdit(false)); }}>
          <CollegeFields v={v} set={setV} codeLocked />
          <div className="row" style={{ gap: 6 }}><button className="btn sm" disabled={busy}>Save</button><button type="button" className="btn ghost sm" onClick={() => setEdit(false)}>Cancel</button></div>
        </form>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, alignItems: 'center' }}>
          <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
            <b>{c.name}</b>
            <span className="muted" style={{ fontSize: 13 }}><span className="mono">{c.code}</span>{c.city ? ` · ${c.city}` : ''}{c.active ? '' : ' · hidden'}</span>
          </div>
          <div className="stack" style={{ '--gap': '2px', fontSize: 13 } as React.CSSProperties}>
            <span><b>{c.regs}</b> registered · {when}</span>
            {c.contact && <span className="muted">{c.contact}</span>}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn chip sm" onClick={() => navigator.clipboard.writeText(c.link).then(() => toast('Link copied'))}>Copy link</button>
            <a className="btn chip sm" href={qr('png')}>QR</a>
            <button type="button" className="btn chip sm" onClick={() => posterPng(c.code).catch(() => toast('Could not make the PNG; use Poster (print)'))}>Poster</button>
            <a className="btn ghost sm" href={qr('poster')} title="Sharp at any size, for printing">Poster (print)</a>
            <a className="btn ghost sm" href={`/admin/hackathon?tab=reg&college=${c.code}`}>Students</a>
            <button type="button" className="btn ghost sm" onClick={() => setEdit(true)}>Edit</button>
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => run(() => setCollegeActive(c.code, !c.active))}>{c.active ? 'Hide' : 'Show'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** For a student who picked Others: move them to a partner college. */
export function MoveCollege({ id, colleges }: { id: string; colleges: { code: string; name: string }[] }) {
  const { busy, run } = useAction();
  if (!colleges.length) return null;
  return (
    <select className="input" style={{ fontSize: 12, padding: '4px 6px', marginTop: 4 }} disabled={busy} defaultValue=""
      onChange={e => e.target.value && run(() => setStudentCollege(id, e.target.value))}>
      <option value="">Move to a partner college…</option>
      {colleges.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
    </select>
  );
}

export function Settings({ level, tests, options }: { level: number; tests: Record<string, string | undefined>; options: { id: string; label: string }[] }) {
  const { busy, run } = useAction();
  const [lv, setLv] = useState(level);
  const [t, setT] = useState<Record<string, string>>(Object.fromEntries(ROUNDS.map(([k]) => [k, tests[k] ?? ''])));
  return (
    <form className="card stack" style={{ padding: 16, '--gap': '14px' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); run(() => saveHkSettings(lv, t)); }}>
      <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
        <b>Level open for new sign-ups</b>
        <span className="muted" style={{ fontSize: 13 }}>Students who register now are marked as joining at this level. Move it to Level 2 once the college rounds are done, and to Level 3 after the mega mock. Everyone already registered goes on to the next level.</span>
        <div className="row" style={{ gap: 6 }}>
          {[1, 2, 3].map(n => <button type="button" key={n} className={'btn chip md'} aria-pressed={lv === n} onClick={() => setLv(n)}>Level {n}</button>)}
        </div>
      </div>
      <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
        <b>The four hackathon mocks</b>
        <span className="muted" style={{ fontSize: 13 }}>Create each mock under Tests as usual (150 questions, 120 minutes), then pick it here. Scores and the college report use these.</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
          {ROUNDS.map(([k, l]) => (
            <label key={k} className="stack" style={{ '--gap': '4px', fontSize: 13 } as React.CSSProperties}>{l}
              <select className="input" value={t[k]} onChange={e => setT({ ...t, [k]: e.target.value })}>
                <option value="">Not set yet</option>
                {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>
      <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save set-up'}</button></div>
    </form>
  );
}

/** WhatsApp chat, Contacted / Added to group switches and a note for one registration. */
export function FollowUp({ id, phone, name, contacted, group, notes }: { id: string; phone: string; name: string; contacted: boolean; group: boolean; notes: string }) {
  const { busy, run } = useAction();
  const [note, setNote] = useState(notes);
  const raw = (name || '').trim().split(/\s+/)[0] || '';
  const first = raw && !/^(aspirant|student|na|test)$/i.test(raw) ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : 'there';
  // The poster page comes first: WhatsApp builds its preview card from the first link in the message.
  const msg = `Hi ${first} \u{1F44B}\nYou're registered for the *MBA-CET Hackathon 2027* by De Educare \u{1F389}\nhttps://portal.deeducare.com/offers/hackathon-youre-in.html\n\n\u{1F4C5} First mock: Sunday 17 or Monday 18 January (tentative). We'll confirm the day and time on WhatsApp.\n\u{1F4DD} 150 questions, 120 minutes, on your phone or laptop\n\u{1F511} Log in at deeducare.com with the same mobile number, 10 minutes early\n\nJoin our MBA-CET group for updates \u{1F447}\nhttps://chat.whatsapp.com/HZX0w2NqOQbLfGHsi5RdNb\nOnce you've joined, reply *JOINED* here so we know you're in \u{2705}\n\nPractise today with a free daily test:\nhttps://portal.deeducare.com/daily/cet\n\nFriends preparing for CET? They can join free:\nhttps://deeducare.com/mba-cet-hackathon/\n\n- Team De Educare`;
  return (
    <div className="stack" style={{ '--gap': '6px', fontSize: 12 } as React.CSSProperties}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <a className="btn chip sm" style={{ background: '#1F9D55', color: '#fff' }} href={`https://api.whatsapp.com/send?phone=${phone.replace(/\D/g, '')}&text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer"
          onClick={() => { if (!contacted) run(() => setFollowUp(id, { contacted: true })); }}>WhatsApp</a>
        <button type="button" className="btn chip sm" aria-pressed={contacted} disabled={busy} onClick={() => run(() => setFollowUp(id, { contacted: !contacted }))}>{contacted ? '✓ Contacted' : 'Contacted?'}</button>
        <button type="button" className="btn chip sm" aria-pressed={group} disabled={busy} onClick={() => run(() => setFollowUp(id, { group: !group }))}>{group ? '✓ In group' : 'Added to group?'}</button>
      </div>
      <input className="input" style={{ fontSize: 12, padding: '5px 8px' }} placeholder="Note (e.g. Instagram: @handle)" value={note} maxLength={500}
        onChange={e => setNote(e.target.value)} onBlur={() => note !== notes && run(() => setFollowUp(id, { notes: note }))} />
    </div>
  );
}

/** The group link shown to registered students in the portal. */
export function GroupLink({ value }: { value: string }) {
  const { busy, run } = useAction();
  const [v, setV] = useState(value);
  return (
    <form className="card row" style={{ padding: 16, gap: 10, alignItems: 'end' }} onSubmit={e => { e.preventDefault(); run(() => saveGroupLink(v)); }}>
      <label className="stack" style={{ '--gap': '4px', fontSize: 13, flex: '1 1 320px' } as React.CSSProperties}>
        <b>Hackathon group link</b>
        <span className="muted">Registered students see a “Join the hackathon WhatsApp group” button on their Hackathon page in the portal.</span>
        <input className="input" value={v} onChange={e => setV(e.target.value)} placeholder="https://chat.whatsapp.com/…" />
      </label>
      <button className="btn" disabled={busy}>Save link</button>
    </form>
  );
}
