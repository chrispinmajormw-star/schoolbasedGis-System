import { useMemo, useState } from 'react';
import { Send, CircleCheck, Info } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { SUS_ITEMS, USEFULNESS_ITEMS, RESPONDENTS, LIKERT } from '../lib/evaluation.js';
import { PageHeader, Field, ErrorNote } from './ui.jsx';

// One statement with a 1-5 agreement scale
function Likert({ n, text, value, onChange, missing }) {
  return (
    <fieldset className={`rounded-xl border p-3 ${missing ? 'border-amber-300 bg-amber-50/40' : 'border-gray-200'}`}>
      <legend className="sr-only">{text}</legend>
      <p className="mb-2 text-[13px] font-medium"><span className="mr-1.5 text-gray-400">{n}.</span>{text}</p>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={text}>
        {LIKERT.map((label, i) => {
          const v = i + 1; const on = value === v;
          return (
            <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange(v)} title={label}
              className={`rounded-lg border px-1 py-1.5 text-center text-[11px] leading-tight transition ${on ? 'border-ink bg-ink text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}>
              <span className="block text-sm font-semibold">{v}</span><span className="hidden sm:block">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-gray-400 sm:hidden"><span>Strongly disagree</span><span>Strongly agree</span></div>
    </fieldset>
  );
}

export default function Feedback({ facilities }) {
  const { profile } = useAuth();
  const districts = useMemo(() => [...new Set((facilities?.features || []).map((f) => f.properties.district))].sort(), [facilities]);
  const [sus, setSus] = useState(Array(10).fill(null));
  const [use, setUse] = useState({});
  const [respondent, setRespondent] = useState('');
  const [district, setDistrict] = useState(profile?.facility_id ? (facilities?.features || []).find((f) => f.properties.id === profile.facility_id)?.properties.district || '' : '');
  const [mostUseful, setMostUseful] = useState('');
  const [improve, setImprove] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const missing = sus.filter((v) => !v).length;

  async function submit(e) {
    e.preventDefault();
    setTried(true); setError('');
    if (missing) { setError(`Please answer all 10 usability statements (${missing} left).`); return; }
    setBusy(true);
    try {
      await api.submitFeedback({ sus, usefulness: use, respondent: respondent || undefined, district: district || undefined, most_useful: mostUseful || undefined, improve: improve || undefined, website });
      setDone(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="scroll-thin h-full overflow-y-auto p-4 sm:p-6">
        <section className="card mx-auto mt-6 max-w-xl p-8 text-center">
          <CircleCheck size={40} className="mx-auto text-green-600" />
          <h1 className="mt-3 text-xl font-semibold">Thank you</h1>
          <p className="mt-2 text-sm text-gray-600">Your answers have been saved. They help make SafeCom more useful for planning in Malawi.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto p-4 sm:p-6">
      <PageHeader title="Give feedback" subtitle="About 5 minutes. Your answers are used to evaluate and improve SafeCom; your name is not recorded with them." />
      <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4">
        <section className="card grid gap-3 p-5 sm:grid-cols-2">
          <Field label="I work with or for">
            <select className="input" value={respondent} onChange={(e) => setRespondent(e.target.value)}>
              <option value="">Choose (optional)</option>
              {RESPONDENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="District">
            <input className="input" list="fb-districts" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Optional" maxLength={80} />
            <datalist id="fb-districts">{districts.map((d) => <option key={d} value={d} />)}</datalist>
          </Field>
        </section>

        <section className="card space-y-2.5 p-5">
          <h2 className="font-semibold">Part 1. Using SafeCom</h2>
          <p className="text-xs text-gray-500">How much do you agree with each statement? Answer all 10, even if you are not sure: give your first impression.</p>
          {SUS_ITEMS.map((t, i) => (
            <Likert key={i} n={i + 1} text={t} value={sus[i]} missing={tried && !sus[i]} onChange={(v) => setSus((x) => x.map((y, j) => (j === i ? v : y)))} />
          ))}
        </section>

        <section className="card space-y-2.5 p-5">
          <h2 className="font-semibold">Part 2. SafeCom for planning and decisions</h2>
          <p className="text-xs text-gray-500">Skip any statement about a part you have not used.</p>
          {USEFULNESS_ITEMS.map(([k, t], i) => (
            <Likert key={k} n={i + 11} text={t} value={use[k] || null} onChange={(v) => setUse((x) => ({ ...x, [k]: v }))} />
          ))}
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Part 3. In your own words</h2>
          <Field label="What was most useful to you?"><textarea className="input min-h-[80px]" value={mostUseful} onChange={(e) => setMostUseful(e.target.value)} maxLength={1000} /></Field>
          <Field label="What should be improved or added?"><textarea className="input min-h-[80px]" value={improve} onChange={(e) => setImprove(e.target.value)} maxLength={1000} /></Field>
          <input type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </section>

        <ErrorNote>{tried && missing ? `Please answer all 10 usability statements (${missing} left).` : error}</ErrorNote>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
          <p className="flex items-center gap-1.5 text-[11px] text-gray-400"><Info size={12} />Part 1 is the System Usability Scale (Brooke, 1996).</p>
          <button type="submit" className="btn-dark" disabled={busy}>{busy ? 'Sending…' : <><Send size={15} />Send answers</>}</button>
        </div>
      </form>
    </div>
  );
}

