import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Download, Link2, Users, MousePointerClick, Activity, MessageSquareText, Info, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useFeedback } from '../../lib/feedback.jsx';
import { SUS_ITEMS, USEFULNESS_ITEMS, RESPONDENTS, susGrade } from '../../lib/evaluation.js';
import { downloadCsv, fmtNum } from '../../lib/decision.js';
import { PageHeader, Stat, Empty, ErrorNote } from '../ui.jsx';

// Friendly names for logged pages and tabs
const PAGES = {
  map: 'Facilities map', dashboard: 'Dashboard', 'my-facility': 'My facility', priorities: 'Priorities', 'priorities:worklist': 'Priorities · worklist',
  'priorities:budget': 'Priorities · budget planner', 'priorities:costs': 'Priorities · unit costs', scenario: 'Flood scenario', analysis: 'Analysis',
  'analysis:gis': 'Analysis · GIS tools', 'analysis:districts': 'Analysis · districts', 'analysis:gaps': 'Analysis · gap heatmap', 'analysis:hotspots': 'Analysis · hotspots',
  'analysis:sensitivity': 'Analysis · sensitivity', history: 'Flood history', actions: 'Action tracker', brief: 'District brief', about: 'How SPI works', help: 'Help center',
  settings: 'Settings', feedback: 'Give feedback', 'admin-facilities': 'Manage facilities', 'admin-users': 'User accounts', 'admin-data': 'Data import', 'admin-evaluation': 'Evaluation',
};
const ROLE = { admin: 'Administrators', manager: 'Facility managers', guest: 'Guests (not signed in)' };
const TONE = { green: 'text-green-700', amber: 'text-amber-700', red: 'text-red-700' };

const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => iso(new Date(Date.now() - n * 864e5));
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const sd = (v) => { if (v.length < 2) return null; const m = mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)); };
const f1 = (v) => (v === null ? '—' : v.toFixed(1));

function Bar({ value, max, color = '#111827' }) {
  return <div className="h-2 flex-1 rounded-full bg-gray-100"><div className="h-2 rounded-full" style={{ width: `${max ? (100 * value) / max : 0}%`, background: color }} /></div>;
}

export default function Evaluation() {
  const { toast } = useFeedback();
  const [from, setFrom] = useState(daysAgo(90));
  const [to, setTo] = useState('');
  const [admins, setAdmins] = useState(false);
  const [fb, setFb] = useState(null);
  const [ev, setEv] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const [a, b] = await Promise.all([api.feedback(from, to), api.evaluation(from, to, admins)]);
      setFb(a); setEv(b);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }, [from, to, admins]);
  useEffect(() => { load(); }, [load]);

  const s = useMemo(() => {
    if (!fb?.length) return null;
    const scores = fb.map((r) => r.sus_score);
    const items = SUS_ITEMS.map((_, i) => mean(fb.map((r) => r.sus[i])));
    const use = USEFULNESS_ITEMS.map(([k, t]) => { const v = fb.map((r) => r.usefulness?.[k]).filter(Boolean); return { k, t, n: v.length, mean: mean(v), agree: v.length ? v.filter((x) => x >= 4).length / v.length : null }; });
    const grades = ['A', 'B–C', 'D', 'F'].map((g) => ({ g, n: scores.filter((x) => susGrade(x).grade === g).length }));
    const who = RESPONDENTS.map(([k, l]) => ({ l, n: fb.filter((r) => r.respondent === k).length })).filter((x) => x.n);
    const sorted = [...scores].sort((a, b) => a - b);
    return { n: fb.length, mean: mean(scores), sd: sd(scores), median: sorted[Math.floor((sorted.length - 1) / 2)], above: scores.filter((x) => x >= 68).length / scores.length, items, use, grades, who };
  }, [fb]);

  const link = `${window.location.origin}${window.location.pathname}#feedback`;
  const copyLink = async () => { try { await navigator.clipboard.writeText(link); toast('Feedback link copied'); } catch { toast(link); } };
  const respondentLabel = (k) => RESPONDENTS.find(([v]) => v === k)?.[1] || '';

  const exportResponses = () => downloadCsv('safecom_feedback_responses.csv', fb.map((r) => ({
    date: r.date, account: r.user_role, respondent: respondentLabel(r.respondent), district: r.district || '',
    ...Object.fromEntries(r.sus.map((v, i) => [`sus${i + 1}`, v])), sus_score: r.sus_score,
    ...Object.fromEntries(USEFULNESS_ITEMS.map(([k]) => [k, r.usefulness?.[k] ?? ''])), most_useful: r.most_useful || '', improve: r.improve || '',
  })));
  const exportUsage = () => downloadCsv('safecom_usage.csv', [
    ...(ev.usage?.byEvent || []).map((r) => ({ table: 'by page', key: PAGES[r.event] || r.event, views: r.n, signed_in_users: r.users })),
    ...(ev.usage?.byWeek || []).map((r) => ({ table: 'by week', key: r.week, views: r.n, signed_in_users: r.users })),
    ...Object.entries(ev.activity || {}).map(([k, v]) => ({ table: 'activity', key: k, views: v, signed_in_users: '' })),
  ]);

  const g = s ? susGrade(s.mean) : null;
  const pages = ev?.usage?.byEvent || [];
  const maxPage = Math.max(1, ...pages.map((p) => p.n));
  const weeks = ev?.usage?.byWeek || [];
  const maxWeek = Math.max(1, ...weeks.map((w) => w.n));
  const signedIn = (ev?.usage?.byRole || []).filter((r) => r.user_role !== 'guest').reduce((a, r) => a + r.users, 0);
  const views = (ev?.usage?.byRole || []).reduce((a, r) => a + r.events, 0);
  const A = ev?.activity || {};

  return (
    <div className="scroll-thin h-full overflow-y-auto p-4 sm:p-6">
      <PageHeader title="Evaluation" subtitle="How pilot users rate SafeCom (System Usability Scale and usefulness for decisions) and how much each part is used." />

      <section className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <label className="text-xs"><span className="label">From</span><input type="date" className="input py-1.5" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs"><span className="label">To</span><input type="date" className="input py-1.5" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="flex gap-1.5 pb-0.5">
          {[[30, 'Last 30 days'], [90, 'Last 90 days']].map(([n, l]) => <button key={n} type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => { setFrom(daysAgo(n)); setTo(''); }}>{l}</button>)}
          <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => { setFrom(''); setTo(''); }}>All time</button>
        </div>
        <label className="flex items-center gap-2 pb-2 text-xs"><input type="checkbox" checked={admins} onChange={(e) => setAdmins(e.target.checked)} />Count administrators in usage</label>
        <button type="button" className="icon-btn ml-auto" title="Refresh" onClick={load} disabled={busy}><RefreshCw size={15} className={busy ? 'animate-spin' : ''} /></button>
      </section>

      <section className="card mb-4 flex flex-wrap items-center gap-3 p-4 text-sm">
        <Link2 size={16} className="text-gray-500" />
        <span className="min-w-0 flex-1">Send pilot users this link to the questionnaire (no account needed): <b className="break-all">{link}</b></span>
        <button type="button" className="btn-dark px-3 py-1.5 text-xs" onClick={copyLink}>Copy link</button>
      </section>

      <ErrorNote>{error}</ErrorNote>

      {/* Questionnaire */}
      <section className="card mb-4 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck size={16} className="text-gray-500" />Questionnaire</h2>
          <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={exportResponses} disabled={!fb?.length}><Download size={14} />All responses (CSV)</button>
        </div>
        {!s ? <Empty icon={ClipboardCheck} title="No responses in this period">Share the questionnaire link above with pilot users.</Empty> : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat icon={Users} label="Responses" value={fmtNum(s.n)} sub={s.who.length ? s.who.slice(0, 2).map((w) => `${w.n} ${w.l.split(' /')[0].toLowerCase()}`).join(' · ') : 'respondent group not given'} />
              <div className="card p-4"><div className="text-xs text-gray-500">Mean SUS score</div><div className={`mt-3 text-2xl font-semibold ${TONE[g.tone]}`}>{f1(s.mean)}</div><div className="text-[11px] text-gray-400">{g.label} · SD {f1(s.sd)} · median {f1(s.median)}</div></div>
              <Stat label="Above the benchmark" value={`${Math.round(100 * s.above)}%`} sub="of responses score 68 or more (average SUS)" />
              <Stat label="Would use it regularly" value={s.use[5].agree === null ? '—' : `${Math.round(100 * s.use[5].agree)}%`} sub={`agree or strongly agree (${s.use[5].n} answers)`} />
            </div>
            {s.n < 5 && <p className="mt-3 flex items-start gap-1.5 text-[11px] text-amber-700"><Info size={12} className="mt-px shrink-0" />With fewer than 5 responses the scores are indicative only.</p>}

            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Decision usefulness <span className="font-normal text-gray-400">(mean, 1–5)</span></h3>
                <ul className="space-y-2.5">
                  {s.use.map((u) => (
                    <li key={u.k} className="text-xs">
                      <div className="mb-1 flex justify-between gap-3"><span>{u.t}</span><span className="shrink-0 font-semibold">{f1(u.mean)} <span className="font-normal text-gray-400">· {u.n}</span></span></div>
                      <Bar value={u.mean || 0} max={5} color={u.mean >= 4 ? '#16a34a' : u.mean >= 3 ? '#f59e0b' : '#dc2626'} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Usability statements <span className="font-normal text-gray-400">(mean, 1–5)</span></h3>
                <ul className="space-y-1.5">
                  {s.items.map((m, i) => {
                    const good = i % 2 === 0 ? m >= 4 : m <= 2; const bad = i % 2 === 0 ? m < 3 : m > 3;
                    return (
                      <li key={i} className="flex items-start justify-between gap-3 text-xs">
                        <span><span className="text-gray-400">{i + 1}.</span> {SUS_ITEMS[i]}</span>
                        <span className={`shrink-0 font-semibold ${good ? 'text-green-700' : bad ? 'text-red-700' : ''}`}>{f1(m)}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-[11px] text-gray-400">Odd statements are positive (higher is better), even statements negative (lower is better).</p>
              </div>
            </div>

            <h3 className="mb-2 mt-6 flex items-center gap-2 text-sm font-semibold"><MessageSquareText size={15} className="text-gray-500" />Comments</h3>
            <ul className="divide-y divide-gray-100 text-xs">
              {fb.filter((r) => r.most_useful || r.improve).slice(0, 50).map((r) => (
                <li key={r.id} className="py-2.5">
                  <div className="mb-1 text-[11px] text-gray-400">{r.date}{r.respondent ? ` · ${respondentLabel(r.respondent)}` : ''}{r.district ? ` · ${r.district}` : ''} · SUS {r.sus_score}</div>
                  {r.most_useful && <p><b>Most useful:</b> {r.most_useful}</p>}
                  {r.improve && <p><b>To improve:</b> {r.improve}</p>}
                </li>
              ))}
              {!fb.some((r) => r.most_useful || r.improve) && <li className="py-2 text-gray-400">No written comments yet.</li>}
            </ul>
          </>
        )}
      </section>

      {/* Usage and activity */}
      <section className="card mb-4 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><MousePointerClick size={16} className="text-gray-500" />Use of SafeCom</h2>
          <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={exportUsage} disabled={!ev}><Download size={14} />CSV</button>
        </div>
        {ev && !ev.usage && <p className="mb-3 text-xs text-amber-700">Run database/migration_010_evaluation.sql in Supabase to start recording usage.</p>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={MousePointerClick} label="Page views" value={fmtNum(views)} sub={admins ? 'including administrators' : 'administrators not counted'} />
          <Stat icon={Users} label="Signed-in users" value={fmtNum(signedIn)} sub="different accounts that used SafeCom" />
          <Stat icon={Activity} label="Assessments" value={fmtNum(A.assessments)} sub={`${fmtNum(A.facilities_assessed)} facilities assessed`} />
          <Stat icon={ClipboardCheck} label="Actions" value={fmtNum(A.actions_created)} sub={`${fmtNum(A.actions_completed)} completed · ${fmtNum(A.actions_from_budget)} from budget plans`} />
        </div>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Most used</h3>
            {!pages.length ? <p className="text-xs text-gray-400">No usage recorded in this period.</p> : (
              <ul className="space-y-2">
                {pages.slice(0, 15).map((p) => (
                  <li key={p.event} className="flex items-center gap-3 text-xs">
                    <span className="w-44 shrink-0 truncate" title={p.event}>{PAGES[p.event] || p.event}</span>
                    <Bar value={p.n} max={maxPage} />
                    <span className="w-24 shrink-0 text-right"><b>{fmtNum(p.n)}</b> <span className="text-gray-400">· {p.users} users</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">By week</h3>
            {!weeks.length ? <p className="text-xs text-gray-400">No usage recorded in this period.</p> : (
              <ul className="space-y-2">
                {weeks.map((w) => (
                  <li key={w.week} className="flex items-center gap-3 text-xs">
                    <span className="w-24 shrink-0">from {w.week}</span>
                    <Bar value={w.n} max={maxWeek} color="#2563eb" />
                    <span className="w-24 shrink-0 text-right"><b>{fmtNum(w.n)}</b> <span className="text-gray-400">· {w.users} users</span></span>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mb-2 mt-5 text-sm font-semibold">Other activity in the period</h3>
            <ul className="grid grid-cols-2 gap-2 text-xs">
              {[['Facility details updated', A.facilities_updated], ['Flood records', A.flood_records], ['New accounts', A.new_accounts], ['Actions completed', A.actions_completed]].map(([l, v]) => (
                <li key={l} className="rounded-xl bg-gray-50 p-2.5"><div className="text-gray-500">{l}</div><div className="text-base font-semibold">{fmtNum(v)}</div></li>
              ))}
            </ul>
            {(ev?.usage?.byRole || []).length > 0 && <p className="mt-3 text-[11px] text-gray-400">{ev.usage.byRole.map((r) => `${ROLE[r.user_role] || r.user_role}: ${fmtNum(r.events)} views`).join(' · ')}</p>}
          </div>
        </div>
        <p className="mt-4 flex items-start gap-1.5 text-[11px] text-gray-400"><Info size={12} className="mt-px shrink-0" />A view is counted when someone opens a page or tab (at most once a minute per page). Only the page and the account role are recorded, never what is typed.</p>
      </section>
    </div>
  );
}
