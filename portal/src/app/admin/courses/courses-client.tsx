'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Chips, Drawer, Field, Head, Status, useAction } from '../ui';
import { deleteCourse, saveCourse, type CourseInput } from './actions';

type Course = CourseInput & { slug: string; exam: string; students: number; paid: number; folders: string[] };

const VALIDITY = { till_exam: 'Till exam date', '6m': '6 months', '12m': '12 months' };
const GURU = { '10/day': '10 a day', '50/day': '50 a day', unlimited: 'Unlimited' };
const INCLUDES = ['Full mocks', 'Sectionals', 'Topic tests', 'Previous papers', 'Daily tests', 'Live classes', 'Recordings', 'Study material'];
const inr = (n: number) => n.toLocaleString('en-IN');
const blank = (examId: string | null): CourseInput => ({ id: null, name: '', examId, price: 0, mrp: 0, validity: 'till_exam', includes: ['Full mocks'], guru: '10/day', channels: ['web', 'app'], status: 'draft', description: '', features: [], badge: '', category: 'test_series', testIds: [] });
type TestRow = { id: string; name: string; slug: string; type: string; examId: string; q: number; draft: boolean; free: boolean };
const TYPE: Record<string, string> = { full_mock: 'Full mocks', sectional: 'Sectionals', topic: 'Topic tests', daily: 'Daily tests', pyq: 'Previous papers', custom: 'Other', practice: 'Other' };

export function CoursesClient({ courses, exams, tests, nodes }: { courses: Course[]; exams: { id: string; name: string }[]; tests: TestRow[]; nodes: { id: string; path: string; examId: string }[] }) {
  const [form, setForm] = useState<CourseInput | null>(null);
  const [del, setDel] = useState<string | null>(null);   // typed name while confirming a delete
  const open = (c: CourseInput | null) => { setDel(null); setForm(c); };
  const current = form?.id ? courses.find(c => c.id === form.id) : undefined;
  const bought = !!current && (current.paid > 0 || current.students > 0);
  const [filter, setFilter] = useState('');
  const { busy, run } = useAction();
  const set = (p: Partial<CourseInput>) => setForm(f => f && { ...f, ...p });

  return (
    <>
      <Head title="Courses & plans" sub="Products students can buy on the website and app">
        <button type="button" className="btn" onClick={() => open(blank(exams[0]?.id ?? null))}>New course</button>
      </Head>
      <div className="tbl-wrap">
        <div className="tbl" style={{ '--minw': '980px', '--cols': 'minmax(0,1.5fr) 90px 90px 120px minmax(0,1.4fr) 90px 90px 80px' } as React.CSSProperties}>
          <div className="tr th"><span>Course</span><span>Exam</span><span>Price</span><span>Validity</span><span>Includes</span><span>Guru</span><span>Students</span><span>Status</span></div>
          {courses.map(c => (
            <button key={c.id} type="button" className="tr" onClick={() => open({ ...c })}>
              <div className="stack" style={{ '--gap': '2px' } as React.CSSProperties}><span className="t">{c.name}</span><span className="s mono">{c.slug} · {c.channels.join(' + ')}</span></div>
              <span>{c.exam}</span>
              <span>{c.price ? '₹' + inr(c.price) : 'Free'}</span>
              <span>{VALIDITY[c.validity as keyof typeof VALIDITY]}</span>
              <span className="s">{c.category === 'coaching' ? 'Coaching · ' : ''}{c.testIds.length} test{c.testIds.length === 1 ? '' : 's'} · {c.includes.join(', ')}</span>
              <span>{GURU[c.guru as keyof typeof GURU]}</span>
              <span>{inr(c.students)}</span>
              <Status s={c.status === 'live' ? 'Live' : 'Draft'} />
            </button>
          ))}
        </div>
      </div>
      <p className="note">The checkout link for a course is <span className="mono">/checkout?plan=&lt;id&gt;</span>. Website buttons already point to these ids. Prices typed on the WordPress site are text, so update them there too when you change a price here.</p>

      {form && (
        <Drawer title={form.id ? 'Edit course' : 'New course'} onClose={() => open(null)}
          foot={del !== null && current ? <>
            <button type="button" className="btn ghost" onClick={() => setDel(null)}>Keep course</button>
            <button type="button" className="btn danger" disabled={busy || (bought && del.trim() !== current.name)} onClick={() => run(() => deleteCourse(current.id!, del), r => r.ok && open(null))}>{busy ? 'Deleting…' : 'Delete for good'}</button>
          </> : <>
            {current && <button type="button" className="btn ghost" style={{ marginRight: 'auto', color: 'var(--bad-solid)' }} onClick={() => setDel('')}>Delete course</button>}
            <button type="button" className="btn ghost" onClick={() => open(null)}>Cancel</button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => saveCourse(form), r => r.ok && open(null))}>{busy ? 'Saving…' : 'Save course'}</button></>}>
          {del !== null && current && (
            <div className="card pad stack" role="alert" style={{ '--gap': '10px', border: '2px solid var(--bad-solid)' } as React.CSSProperties}>
              <b>Delete {current.name}?</b>
              <span className="s">This can’t be undone. The course comes off the website and app, and its folder link on the Tests screen is removed. Its tests stay in Admin → Tests.</span>
              {bought
                ? <span className="s"><b>{inr(current.students)} student{current.students === 1 ? '' : 's'} will lose access</b> to this course{current.paid ? <>, including people who paid ({inr(current.paid)} paid order{current.paid === 1 ? '' : 's'})</> : null}. Payment records and invoices stay in Admin → Payments.</span>
                : <span className="s">Nobody has bought or been given this course.</span>}
              {bought && <Field label={`Type ${current.name} to confirm`}><input className="input" value={del} onChange={e => setDel(e.target.value)} autoFocus /></Field>}
            </div>
          )}
          <Field label="Course name" req><input className="input" value={form.name} placeholder="CAT Test Series" onChange={e => set({ name: e.target.value })} /></Field>
          <Field label="Exam">
            <select className="input" value={form.examId ?? ''} onChange={e => set({ examId: e.target.value || null })}>
              <option value="">Any exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <div className="form-grid" style={{ '--min': '160px' } as React.CSSProperties}>
            <Field label="Price (₹, incl. GST)"><input className="input" type="number" min={0} value={form.price} onChange={e => set({ price: Number(e.target.value) })} /></Field>
            <Field label="MRP (₹, shown struck through)"><input className="input" type="number" min={0} value={form.mrp} onChange={e => set({ mrp: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Type" group hint="EMI is offered at checkout for coaching only">
            <Chips options={['test_series', 'coaching']} labels={{ test_series: 'Test series / mocks', coaching: 'Coaching' }} value={form.category} onChange={v => set({ category: v as string })} />
          </Field>
          <Field label={`Tests in this course · ${form.testIds.length} ticked`} hint="Students who buy this plan can take these tests">
            <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
              <input className="input" value={filter} placeholder="Filter tests, e.g. mock" onChange={e => setFilter(e.target.value)} />
              <div className="list" style={{ maxHeight: 280, overflowY: 'auto' }}>
                {(() => {
                  const list = tests.filter(t => (!form.examId || t.examId === form.examId) && (!filter || (t.name + ' ' + t.slug).toLowerCase().includes(filter.toLowerCase())));
                  if (!list.length) return <div className="list-row note">No tests for this exam yet. Make them in Tests → New test or Upload tests.</div>;
                  const groups = [...new Set(list.map(t => t.type))];
                  return groups.map(g => {
                    const inG = list.filter(t => t.type === g);
                    const all = inG.every(t => form.testIds.includes(t.id));
                    return (
                      <div key={g} className="stack" style={{ '--gap': '0' } as React.CSSProperties}>
                        <label className="list-row" style={{ fontWeight: 800, fontSize: 13, background: 'var(--sunk)' }}>
                          <input type="checkbox" checked={all} onChange={() => set({ testIds: all ? form.testIds.filter(id => !inG.some(t => t.id === id)) : [...new Set([...form.testIds, ...inG.map(t => t.id)])] })} />
                          {TYPE[g] ?? g} · all {inG.length}
                        </label>
                        {inG.map(t => (
                          <label key={t.id} className="list-row" style={{ fontSize: 13 }}>
                            <input type="checkbox" checked={form.testIds.includes(t.id)} onChange={e => set({ testIds: e.target.checked ? [...form.testIds, t.id] : form.testIds.filter(x => x !== t.id) })} />
                            <span style={{ flex: 1 }}>{t.name}</span><span className="mono note">{t.slug} · {t.q} Q{t.draft ? ' · draft' : ''}{t.free ? ' · free' : ''}</span>
                          </label>
                        ))}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </Field>
          {form.id && <Link className="btn ghost sm" style={{ alignSelf: 'flex-start' }} href={`/admin/tests?course=${form.id}`}>Manage this course's tests (edit, copy, move) →</Link>}
          <Field label="Tests-screen folder" hint={(() => { const f = courses.find(x => x.id === form.id)?.folders ?? []; return f.length ? `Its tests show in: ${f.join(', ')}. Students who bought it also see it under My courses.` : 'Students who bought it see its tests under My courses. Pick a folder to also list them there for everyone.'; })()}>
            <select className="input" value={form.nodeId ?? ''} onChange={e => set({ nodeId: e.target.value })}>
              <option value="">Keep as it is</option>{nodes.filter(n => !form.examId || n.examId === form.examId).map(n => <option key={n.id} value={n.id}>{n.path}</option>)}
            </select>
          </Field>
          <Field label="Validity" group><Chips options={Object.keys(VALIDITY)} labels={VALIDITY} value={form.validity} onChange={v => set({ validity: v as string })} /></Field>
          <Field label="Includes" group hint="Shown on the plan card"><Chips options={INCLUDES} value={form.includes} onChange={v => set({ includes: v as string[] })} /></Field>
          <Field label="Guru quota" group><Chips options={Object.keys(GURU)} labels={GURU} value={form.guru} onChange={v => set({ guru: v as string })} /></Field>
          <Field label="Sell on" group><Chips options={['web', 'app']} labels={{ web: 'Web', app: 'App' }} value={form.channels} onChange={v => set({ channels: v as string[] })} /></Field>
          <Field label="Status" group><Chips options={['live', 'draft']} labels={{ live: 'Live', draft: 'Draft' }} value={form.status} onChange={v => set({ status: v as string })} /></Field>
          <Field label="Short description"><input className="input" value={form.description} onChange={e => set({ description: e.target.value })} /></Field>
          <Field label="Feature lines" hint="One per line, shown with ticks on the Plans page">
            <textarea className="input" rows={4} value={form.features.join('\n')} onChange={e => set({ features: e.target.value.split('\n') })} />
          </Field>
          <Field label="Badge"><input className="input" value={form.badge} placeholder="Most popular" onChange={e => set({ badge: e.target.value })} /></Field>
        </Drawer>
      )}
    </>
  );
}
