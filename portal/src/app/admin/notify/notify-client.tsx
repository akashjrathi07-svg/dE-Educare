'use client';
import { useEffect, useState } from 'react';
import { Chips, Drawer, Field, useAction } from '../ui';
import { PushSwitch } from '@/components/push-opt-in';
import { cancelPush, createPush, deletePromo, previewAudience, savePromo, setDailyReminder, setPromoActive, uploadPromoImage, type PromoInput } from './actions';
import { BannerView, PopupCard, PROMO_IMAGE } from '@/components/promos';

export type Ref = { id: string; name: string; slug?: string };
type Audience = { exam?: string; hasPlan?: string; notPlan?: string; user?: string };
type Sent = { id: string; kind: string; title: string; body: string; url: string; audience: Audience; status: string; when: string; recipients: number; delivered: number; clicks: number };
type PromoRow = Omit<PromoInput, 'id'> & { id: string; views: number; clicks: number; closes: number; running: boolean };

const PLACES: Record<string, string> = { dashboard: 'Dashboard', tests: 'Tests library', results: 'Results', practice: 'Practice', plans: 'Plans page' };
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) + '%' : '—');

/** "SNAP students · not owning CET Test Series" */
function describe(a: Audience, exams: Ref[], courses: Ref[]) {
  if (a.user) return 'Only you (test)';
  const name = (id?: string) => courses.find(c => c.id === id)?.name.replace(' (not on sale)', '') ?? 'a plan';
  return [a.exam ? (exams.find(e => e.id === a.exam)?.name ?? a.exam) + ' students' : 'All students',
    a.hasPlan && 'who own ' + name(a.hasPlan), a.notPlan && 'who don’t own ' + name(a.notPlan)].filter(Boolean).join(' · ');
}

/** Who gets it: exam, and owns / doesn't own a plan. */
function AudiencePicker({ value, onChange, exams, courses }: { value: Audience; onChange: (a: Audience) => void; exams: Ref[]; courses: Ref[] }) {
  const mode = value.hasPlan ? 'has' : value.notPlan ? 'not' : 'any';
  const plan = value.hasPlan ?? value.notPlan ?? '';
  return (
    <>
      <Field label="Students preparing for">
        <select className="input" value={value.exam ?? ''} onChange={e => onChange({ ...value, exam: e.target.value || undefined })}>
          <option value="">Every exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </Field>
      <Field label="Plan">
        <select className="input" value={mode} onChange={e => {
          const m = e.target.value, p = plan || courses[0]?.id;
          onChange({ exam: value.exam, ...(m === 'has' ? { hasPlan: p } : m === 'not' ? { notPlan: p } : {}) });
        }}>
          <option value="any">Everyone, bought or not</option>
          <option value="not">Only students who have NOT bought…</option>
          <option value="has">Only students who HAVE bought…</option>
        </select>
      </Field>
      {mode !== 'any' && (
        <Field label={mode === 'not' ? 'Not bought' : 'Bought'}>
          <select className="input" value={plan} onChange={e => onChange({ exam: value.exam, ...(mode === 'has' ? { hasPlan: e.target.value } : { notPlan: e.target.value }) })}>
            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      )}
    </>
  );
}

function useReach(a: Audience) {
  const [r, setR] = useState<{ students: number; devices: number } | null>(null);
  const key = JSON.stringify(a);
  useEffect(() => { let on = true; previewAudience(a).then(x => on && setR(x)).catch(() => {}); return () => { on = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return r;
}

const LINKS = [['/', 'Dashboard'], ['/daily/snap', 'SNAP daily test'], ['/daily/mba-cet', 'CET daily test'], ['/daily/cat', 'CAT daily test'], ['/tests', 'Tests library'], ['/plans', 'Plans page'], ['/practice', 'Practice']] as const;

export function PushPanel({ exams, courses, stats, history, dailyOn }: {
  exams: Ref[]; courses: Ref[]; dailyOn: boolean; history: Sent[];
  stats: { devices: number; students: number; total: number; byExam: { exam: string; n: number }[] };
}) {
  const { busy, run } = useAction();
  const [f, setF] = useState({ title: '', body: '', url: '/', audience: {} as Audience, later: false, sendAt: '' });
  const reach = useReach(f.audience);
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const links = [...LINKS, ...courses.filter(c => c.slug && !c.name.includes('(not on sale)')).map(c => ['/checkout?plan=' + c.slug, 'Buy: ' + c.name] as const)];
  const send = (testOnly: boolean) => {
    if (!testOnly && !confirm(f.later ? 'Schedule this notification?' : `Send this now to ${reach?.devices ?? 'all'} device(s)? It can’t be taken back.`)) return;
    run(() => createPush({ title: f.title, body: f.body, url: f.url, audience: f.audience, sendAt: f.later ? f.sendAt : null, testOnly }),
      r => r.ok && !testOnly && set({ title: '', body: '' }));
  };
  return (
    <div className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <div className="grid" style={{ '--min': '170px', '--gap': '10px' } as React.CSSProperties}>
        <div className="stat"><span className="k">Students with notifications on</span><span className="v" style={{ fontSize: 28 }}>{stats.students}</span><span className="s">of {stats.total} · {pct(stats.students, stats.total)}</span></div>
        <div className="stat"><span className="k">Devices</span><span className="v" style={{ fontSize: 28 }}>{stats.devices}</span><span className="s">phones and computers</span></div>
        <div className="stat"><span className="k">By exam</span><span className="s" style={{ marginTop: 6 }}>{stats.byExam.map(b => `${b.exam} ${b.n}`).join(' · ') || 'No one yet'}</span></div>
      </div>
      <PushSwitch admin />
      <p className="note" style={{ margin: 0 }}>Students turn notifications on from a card on their dashboard (once per device). They work on Android phones, the Android app and computers; on iPhone only when the portal is added to the home screen.</p>

      <div className="card pad stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}>
            <b style={{ fontSize: 16 }}>Daily test reminder</b>
            <span className="muted" style={{ fontSize: 13 }}>Every day at 8:00 am: “Today’s SNAP daily test is live”, sent to students of each exam that has a daily test that day. Tapping it opens the test.</span>
          </div>
          <button type="button" className={'btn sm ' + (dailyOn ? 'ghost' : '')} disabled={busy} onClick={() => run(() => setDailyReminder(!dailyOn))}>{dailyOn ? 'On · turn off' : 'Off · turn on'}</button>
        </div>
      </div>

      <div className="card pad stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <b style={{ fontSize: 16 }}>New notification</b>
        <div className="grid" style={{ '--min': '260px', '--gap': '12px' } as React.CSSProperties}>
          <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <Field label="Title" req hint={`${f.title.length}/80 · keep it short, it’s the bold line`}>
              <input className="input" maxLength={80} value={f.title} onChange={e => set({ title: e.target.value })} placeholder="CET Test Series is live" />
            </Field>
            <Field label="Message" hint={`${f.body.length}/220`}>
              <textarea className="input" rows={3} maxLength={220} value={f.body} onChange={e => set({ body: e.target.value })} placeholder="30 full mocks, 40 sectionals and topic tests. Launch price ₹1,800 till 31 Dec." />
            </Field>
            <Field label="Opens" hint="Where the student lands when they tap it">
              <select className="input" value={links.some(l => l[0] === f.url) ? f.url : 'custom'} onChange={e => set({ url: e.target.value === 'custom' ? '/' : e.target.value })}>
                {links.map(([u, l]) => <option key={u} value={u}>{l}</option>)}<option value="custom">Another portal page…</option>
              </select>
            </Field>
            {!links.some(l => l[0] === f.url) && (
              <Field label="Portal page" hint="Starts with /, e.g. /test/snap-mock-6">
                <input className="input" value={f.url} onChange={e => set({ url: e.target.value })} />
              </Field>
            )}
          </div>
          <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <AudiencePicker value={f.audience} onChange={a => set({ audience: a })} exams={exams} courses={courses} />
            <Field label="When">
              <select className="input" value={f.later ? 'later' : 'now'} onChange={e => set({ later: e.target.value === 'later' })}><option value="now">Send now</option><option value="later">Schedule…</option></select>
            </Field>
            {f.later && <Field label="Date and time (India)"><input className="input" type="datetime-local" value={f.sendAt} onChange={e => set({ sendAt: e.target.value })} /></Field>}
            <div className="alert info">{reach ? `Reaches ${reach.devices} device${reach.devices === 1 ? '' : 's'} · ${reach.students} student${reach.students === 1 ? '' : 's'} in this group` : 'Counting…'}</div>
          </div>
        </div>
        <div className="push-preview" aria-label="Preview">
          <span className="push-preview__app">DE Educare · now</span>
          <b>{f.title || 'Title'}</b><span>{f.body || 'Message'}</span>
        </div>
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" disabled={busy || !f.title} onClick={() => send(true)}>Send a test to me</button>
          <button type="button" className="btn" disabled={busy || !f.title || (f.later && !f.sendAt)} onClick={() => send(false)}>{f.later ? 'Schedule' : 'Send now'}</button>
        </div>
      </div>

      <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
        <span className="eyebrow">Sent and scheduled</span>
        <div className="tbl-wrap">
          <div className="tbl" style={{ '--minw': '820px', '--cols': 'minmax(0,1.8fr) minmax(0,1.2fr) 120px 80px 80px 70px 90px' } as React.CSSProperties}>
            <div className="tr th"><span>Notification</span><span>To</span><span>When</span><span>Sent to</span><span>Delivered</span><span>Opened</span><span /></div>
            {history.length === 0 && <div className="empty">Nothing sent yet.</div>}
            {history.map(h => (
              <div key={h.id} className="tr">
                <span className="stack" style={{ '--gap': '1px' } as React.CSSProperties}><b>{h.kind === 'daily' ? '⏰ ' : ''}{h.title}</b><span className="s">{h.body}</span></span>
                <span className="s">{describe(h.audience, exams, courses)}</span>
                <span className="s">{h.status === 'scheduled' ? <span className="tag pri">Scheduled · {h.when}</span> : h.status === 'cancelled' ? <span className="tag bad">Cancelled</span> : h.when}</span>
                <span className="mono">{h.status === 'sent' ? h.recipients : '—'}</span>
                <span className="mono">{h.status === 'sent' ? h.delivered : '—'}</span>
                <span className="mono" title={pct(h.clicks, h.delivered) + ' of delivered'}>{h.status === 'sent' ? h.clicks : '—'}</span>
                <span>{h.status === 'scheduled' && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => confirm('Cancel this notification?') && run(() => cancelPush(h.id))}>Cancel</button>}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const blank = (): PromoInput => ({ id: null, kind: 'banner', title: '', body: '', cta: 'Know more', url: '/plans', places: ['dashboard'], audience: {}, startsAt: '', endsAt: '', active: false, image: '' });

export function PromoPanel({ exams, courses, promos }: { exams: Ref[]; courses: Ref[]; promos: PromoRow[] }) {
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<PromoInput | null>(null);
  const set = (p: Partial<PromoInput>) => setEdit(e => e && { ...e, ...p });
  const buy = courses.filter(c => c.slug && !c.name.includes('(not on sale)'));
  return (
    <div className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="note" style={{ margin: 0, maxWidth: 640 }}>A <b>banner</b> sits at the top of the pages you pick. A <b>pop-up</b> opens over the page a few seconds after it loads, at most once a day per student. Students who close one don’t see it again that day.</p>
        <button type="button" className="btn" onClick={() => setEdit(blank())}>New banner or pop-up</button>
      </div>
      <div className="tbl-wrap">
        <div className="tbl" style={{ '--minw': '900px', '--cols': '80px minmax(0,1.6fr) minmax(0,1fr) minmax(0,1.1fr) 64px 64px 70px 150px' } as React.CSSProperties}>
          <div className="tr th"><span>Type</span><span>Message</span><span>Shows on</span><span>To</span><span>Seen</span><span>Tapped</span><span>Closed</span><span /></div>
          {promos.length === 0 && <div className="empty">No banners or pop-ups yet.</div>}
          {promos.map(p => (
            <div key={p.id} className="tr">
              <span><span className={'tag ' + (p.running ? 'ok' : '')}>{p.kind === 'popup' ? 'Pop-up' : 'Banner'}</span></span>
              <span className="stack" style={{ '--gap': '1px' } as React.CSSProperties}>{p.image && <img src={p.image} alt="" style={{ width: 96, borderRadius: 6, aspectRatio: p.kind === 'popup' ? '16 / 9' : '4 / 1', objectFit: 'cover' }} />}<b>{p.title}</b><span className="s">{p.cta} → {p.url}{p.endsAt ? ` · till ${p.endsAt}` : ''}</span></span>
              <span className="s">{p.places.map(x => PLACES[x] ?? x).join(', ')}</span>
              <span className="s">{describe(p.audience, exams, courses)}</span>
              <span className="mono">{p.views}</span>
              <span className="mono" title={pct(p.clicks, p.views) + ' of views'}>{p.clicks}</span>
              <span className="mono">{p.closes}</span>
              <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                <button type="button" className={'btn sm ' + (p.active ? 'ghost' : '')} disabled={busy} onClick={() => run(() => setPromoActive(p.id, !p.active))}>{p.active ? 'Turn off' : 'Turn on'}</button>
                <button type="button" className="btn ghost sm" onClick={() => setEdit({ ...p })}>Edit</button>
                <button type="button" className="btn ghost sm" aria-label={'Delete ' + p.title} disabled={busy} onClick={() => confirm('Delete this ' + (p.kind === 'popup' ? 'pop-up' : 'banner') + '?') && run(() => deletePromo(p.id))}>✕</button>
              </span>
            </div>
          ))}
        </div>
      </div>

      {edit && (
        <Drawer title={edit.id ? 'Edit' : 'New banner or pop-up'} onClose={() => setEdit(null)}
          foot={<><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => savePromo(edit), r => r.ok && setEdit(null))}>{busy ? 'Saving…' : 'Save'}</button></>}>
          <Field label="Type" group><Chips options={['banner', 'popup'] as const} labels={{ banner: 'Banner', popup: 'Pop-up' }} value={edit.kind} onChange={v => set({ kind: v as 'banner' | 'popup' })} /></Field>
          <Field label="Heading" req><input className="input" maxLength={90} value={edit.title} onChange={e => set({ title: e.target.value })} placeholder="New: CET Test Series 2027" /></Field>
          <Field label="Text" hint={`${edit.body.length}/300`}><textarea className="input" rows={3} maxLength={300} value={edit.body} onChange={e => set({ body: e.target.value })} placeholder="30 full mocks, 40 sectionals and topic tests for every topic, with section-wise speed analysis." /></Field>
          <Field label="Button text"><input className="input" maxLength={30} value={edit.cta} onChange={e => set({ cta: e.target.value })} /></Field>
          <Field label="Button opens" hint="A portal page, or a deeducare.com page">
            <input className="input" list="promo-links" value={edit.url} onChange={e => set({ url: e.target.value })} />
          </Field>
          <datalist id="promo-links">{buy.map(c => <option key={c.id} value={'/checkout?plan=' + c.slug}>{'Buy ' + c.name}</option>)}<option value="/plans">Plans page</option><option value="https://deeducare.com/mba-cet/">Website: MBA-CET page</option></datalist>
          <PromoImage kind={edit.kind} value={edit.image} onChange={image => set({ image })} />
          <Field label="Show on" group hint="Pick the important pages only. Not shown inside a test.">
            <Chips options={Object.keys(PLACES)} labels={PLACES} value={edit.places} onChange={v => set({ places: v as string[] })} />
          </Field>
          <AudiencePicker value={edit.audience} onChange={a => set({ audience: a })} exams={exams} courses={courses} />
          <div className="grid" style={{ '--min': '140px', '--gap': '10px' } as React.CSSProperties}>
            <Field label="From (optional)"><input className="input" type="date" value={edit.startsAt} onChange={e => set({ startsAt: e.target.value })} /></Field>
            <Field label="Till (optional)"><input className="input" type="date" value={edit.endsAt} onChange={e => set({ endsAt: e.target.value })} /></Field>
          </div>
          <label className="row" style={{ gap: 8, fontSize: 13, fontWeight: 700 }}><input type="checkbox" checked={edit.active} onChange={e => set({ active: e.target.checked })} /> On (students see it)</label>
          <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
            <span className="eyebrow">Preview · how students see it</span>
            <div className="promo-preview">
              {edit.kind === 'banner'
                ? <BannerView p={{ ...edit, title: edit.title || 'Heading', url: '#' }} onClose={() => {}} />
                : <PopupCard p={{ ...edit, id: 'preview', title: edit.title || 'Heading', url: '#' }} onClose={() => {}} />}
            </div>
          </div>
        </Drawer>
      )}
    </div>
  );
}

/** Image for a banner or pop-up: upload, preview, remove. Shows the size that fits best. */
function PromoImage({ kind, value, onChange }: { kind: 'banner' | 'popup'; value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [dims, setDims] = useState('');
  const size = PROMO_IMAGE[kind];
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setMsg('');
    const fd = new FormData(); fd.append('file', f);
    const r = await uploadPromoImage(fd).catch(() => ({ ok: false as const, message: 'Upload failed. Please try again.' }));
    setBusy(false);
    if (r.ok) onChange(r.url); else setMsg(r.message);
  };
  const want = size.w / size.h;
  return (
    <Field label="Image (optional)" hint={`Best size: ${size.w} × ${size.h} px (${kind === 'banner' ? '4:1, a wide strip' : '16:9'}). PNG, JPEG or WebP, under 2 MB. Keep text and faces in the middle; the edges may be trimmed on phones.`}>
      <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
        {value ? (
          <>
            <img src={value} alt="" style={{ width: '100%', aspectRatio: size.ratio, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }}
              onLoad={e => { const i = e.currentTarget; setDims(`${i.naturalWidth} × ${i.naturalHeight}` + (Math.abs(i.naturalWidth / i.naturalHeight - want) > 0.08 ? ' · not the suggested shape, so it is trimmed to fit' : ' · good fit')); }} />
            {dims && <span className="note" style={{ margin: 0 }}>Your image: {dims}</span>}
            <div className="row" style={{ gap: 8 }}>
              <label className="btn ghost sm" style={{ cursor: 'pointer' }}>Replace<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.target.files?.[0])} /></label>
              <button type="button" className="btn ghost sm" onClick={() => { onChange(''); setDims(''); }}>Remove</button>
            </div>
          </>
        ) : (
          <label className="promo-drop" style={{ aspectRatio: size.ratio }}>
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.target.files?.[0])} />
            <span>{busy ? 'Uploading…' : `Tap to upload · ${size.w} × ${size.h}`}</span>
          </label>
        )}
        {msg && <span className="alert err">{msg}</span>}
      </div>
    </Field>
  );
}
