import { useMemo, useState } from 'react';
import { Sliders, Play, Loader2, Download, Info, ListOrdered, Shuffle, Sigma, Layers } from 'lucide-react';
import { CLASS_STYLE } from '../lib/api.js';
import { typeOf } from '../lib/facilityTypes.js';
import { sensitivity, fmtNum, downloadCsv } from '../lib/decision.js';
import { Filters } from './Priorities.jsx';
import { Seg, Stat, ClassPill, FloodPill, Empty } from './ui.jsx';

const pc = (v, d = 0) => (v === null || v === undefined ? '—' : `${(100 * v).toFixed(d)}%`);

function verdict(r) {
  const k = r.kept.mean;
  if (k >= 0.8) return { tone: 'green', text: 'Robust', note: 'The priority list hardly depends on the exact weights.' };
  if (k >= 0.6) return { tone: 'amber', text: 'Moderately sensitive', note: 'Most priorities hold, but some facilities near the cut-off move in or out. Review the most influential weights below with stakeholders.' };
  return { tone: 'red', text: 'Sensitive', note: 'The priority list changes a lot with the weights. Agree the weights with stakeholders before using the list.' };
}
const TONE = { green: 'bg-green-50 text-green-900', amber: 'bg-amber-50 text-amber-900', red: 'bg-red-50 text-red-900' };

export default function Sensitivity({ facilities, checklists, answers, onPick }) {
  const [pct, setPct] = useState(0.2);
  const [topN, setTopN] = useState(20);
  const [filters, setFilters] = useState({ district: 'all', type: 'all', floodOnly: false });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const RUNS = 200; const SEED = 1;

  const features = useMemo(() => (facilities?.features || []).filter(({ properties: p }) => (filters.district === 'all' || p.district === filters.district)
    && (filters.type === 'all' || p.facility_type === filters.type) && (!filters.floodOnly || p.flood_level > 0)), [facilities, filters]);
  const settings = `${pct}|${topN}|${filters.district}|${filters.type}|${filters.floodOnly}`;
  const stale = result && result.settings !== settings;

  function run() {
    setBusy(true);
    setTimeout(() => { // let the spinner show before the calculation blocks the page
      const r = sensitivity(features, checklists, answers, { pct, runs: RUNS, topN, seed: SEED });
      setResult(r ? { ...r, settings, filters } : { empty: true, settings });
      setBusy(false);
    }, 30);
  }

  const v = result && !result.empty ? verdict(result) : null;
  const where = result?.filters ? [result.filters.district !== 'all' && result.filters.district, result.filters.type !== 'all' && typeOf(result.filters.type).plural.toLowerCase(), result.filters.floodOnly && 'flood zones only'].filter(Boolean).join(', ') : '';

  const exportTop = () => downloadCsv('safecom_sensitivity_top.csv', result.top.map((t) => ({
    rank: t.rank, facility: t.p.name, type: typeOf(t.p.facility_type).label, district: t.p.district, spi: Math.round(t.spi * 10) / 10, rps: Math.round(t.rps * 10) / 10,
    in_top_share_pct: Math.round(100 * t.freqTop), same_class_share_pct: Math.round(100 * t.classStable), variation_pct: 100 * result.pct, runs: result.runs, seed: result.seed,
  })));
  const exportOat = () => downloadCsv('safecom_sensitivity_weights.csv', result.oneAtATime.map((o) => ({
    weight: o.label, indicator: o.indicator, change_pct: 100 * result.pct,
    top_kept_if_raised_pct: Math.round(100 * o.up.kept), top_kept_if_lowered_pct: Math.round(100 * o.down.kept),
    facilities_changing_class_if_raised: o.up.changed, facilities_changing_class_if_lowered: o.down.changed,
    mean_spi_change_points: Math.round(100 * Math.max(o.up.dSpi, o.down.dSpi)) / 100,
  })));

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 font-semibold"><Sliders size={16} className="text-gray-500" />How much do the results depend on the weights?</h2>
            <p className="mt-1 text-xs text-gray-500">Every checklist weight, and the road distance factor in the Risk Priority Score, is changed at random within the range below, {RUNS} times. SafeCom then checks how many facilities stay in the top of the priority list and how many change preparedness class. Each weight is also changed on its own to show which ones matter most.</p>
          </div>
          <Filters facilities={facilities} value={filters} onChange={setFilters} />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2 text-xs"><span className="text-gray-500">Vary weights by</span><Seg value={pct} onChange={setPct} options={[[0.1, '±10%'], [0.2, '±20%'], [0.3, '±30%']]} /></div>
          <div className="flex items-center gap-2 text-xs"><span className="text-gray-500">Priority list</span><Seg value={topN} onChange={setTopN} options={[[10, 'Top 10'], [20, 'Top 20'], [50, 'Top 50']]} /></div>
          <button type="button" className="btn-dark" disabled={busy || !checklists || !answers} onClick={run}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}{busy ? 'Testing…' : result ? 'Run again' : 'Run test'}</button>
          {stale && <span className="text-[11px] text-amber-700">Settings changed: run the test again.</span>}
        </div>
      </section>

      {!result ? (
        <section className="card p-5 text-sm text-gray-500">Choose the range and press <b>Run test</b>. It takes a few seconds for thousands of facilities.</section>
      ) : result.empty ? (
        <Empty icon={Sliders} title="Not enough assessed facilities">At least two assessed facilities are needed for this selection.</Empty>
      ) : (
        <>
          <section className={`rounded-2xl p-4 text-sm ${TONE[v.tone]}`}>
            <p><b>{v.text}.</b> With every weight varied by ±{Math.round(100 * result.pct)}%{where ? ` (${where})` : ''}, on average {pc(result.kept.mean)} of the top {result.N} facilities stay in the top {result.N} (worst run {pc(result.kept.min)}), and {pc(result.classChange.mean, 1)} of facilities change preparedness class. {v.note}</p>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={ListOrdered} label={`Top ${result.N} kept`} value={pc(result.kept.mean)} sub={`worst run ${pc(result.kept.min)} · 5th percentile ${pc(result.kept.p5)}`} />
            <Stat icon={Shuffle} label="Change class" value={pc(result.classChange.mean, 1)} sub={`of ${fmtNum(result.n)} facilities on average · ${fmtNum(result.unstableClass)} in most runs`} />
            <Stat icon={Sigma} label="Rank correlation" value={result.rho ? result.rho.mean.toFixed(3) : '—'} sub={result.rho ? `Spearman ρ, lowest ${result.rho.min.toFixed(3)} · ${fmtNum(result.floodedN)} facilities in flood zones` : 'needs 3+ facilities in flood zones'} />
            <Stat icon={Layers} label="Always in the top" value={`${result.alwaysTop} of ${result.N}`} sub="in the top list in at least 95% of runs" tone={result.alwaysTop >= 0.8 * result.N ? 'green' : undefined} />
          </div>

          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Top {result.N} priorities: how often they stay</h3>
                <p className="text-[11px] text-gray-400">Facilities ranked first with the current weights. A facility that stays in the top list in almost every run is a safe priority.</p>
              </div>
              <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={exportTop}><Download size={14} />CSV</button>
            </div>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                  <tr><th className="py-2 pr-3 font-medium">#</th><th className="py-2 pr-3 font-medium">Facility</th><th className="py-2 pr-3 font-medium">SPI</th><th className="py-2 pr-3 font-medium">Flood</th><th className="py-2 pr-3 text-right font-medium">RPS</th><th className="w-56 py-2 pr-3 font-medium">Stays in top {result.N}</th><th className="py-2 text-right font-medium">Same class</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.top.map((t) => (
                    <tr key={t.p.id}>
                      <td className="py-2 pr-3 text-gray-400">{t.rank}</td>
                      <td className="py-2 pr-3"><button type="button" className="text-left font-medium hover:underline" onClick={() => onPick?.(t.p.id)}>{t.p.name}</button><div className="text-[11px] text-gray-400">{typeOf(t.p.facility_type).label} · {t.p.district}</div></td>
                      <td className="py-2 pr-3"><ClassPill cls={t.cls} spi={Math.round(t.spi * 10) / 10} /></td>
                      <td className="py-2 pr-3"><FloodPill level={t.p.flood_level} /></td>
                      <td className="py-2 pr-3 text-right">{t.rps.toFixed(1)}</td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-gray-100"><div className="h-2 rounded-full" style={{ width: `${100 * t.freqTop}%`, background: t.freqTop >= 0.95 ? '#16a34a' : t.freqTop >= 0.6 ? '#f59e0b' : '#dc2626' }} /></div>
                          <span className="w-10 text-right text-xs font-semibold">{pc(t.freqTop)}</span>
                        </div>
                      </td>
                      <td className="py-2 text-right text-xs">{pc(t.classStable)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Which weights matter most</h3>
                <p className="text-[11px] text-gray-400">Each weight raised and lowered by {Math.round(100 * result.pct)}% on its own, the others unchanged. Most influential first.</p>
              </div>
              <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={exportOat}><Download size={14} />CSV</button>
            </div>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Weight</th>
                    <th className="py-2 pr-3 text-right font-medium">Top {result.N} kept (raised / lowered)</th>
                    <th className="py-2 pr-3 text-right font-medium">Facilities changing class (raised / lowered)</th>
                    <th className="py-2 text-right font-medium">Mean SPI change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(showAll ? result.oneAtATime : result.oneAtATime.slice(0, 10)).map((o) => (
                    <tr key={o.indicator}>
                      <td className="py-2 pr-3 font-medium">{o.label}</td>
                      <td className="py-2 pr-3 text-right">{pc(o.up.kept)} / {pc(o.down.kept)}</td>
                      <td className="py-2 pr-3 text-right">{fmtNum(o.up.changed)} / {fmtNum(o.down.changed)}</td>
                      <td className="py-2 text-right">{o.indicator === 'road_coef' ? '—' : `${Math.max(o.up.dSpi, o.down.dSpi).toFixed(2)} pts`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.oneAtATime.length > 10 && <button type="button" className="mt-2 text-xs font-medium text-gray-600 underline" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show the 10 most influential' : `Show all ${result.oneAtATime.length}`}</button>}
          </section>

          <p className="flex items-start gap-1.5 text-[11px] text-gray-400"><Info size={12} className="mt-px shrink-0" />Monte Carlo test: {result.runs} runs, random seed {result.seed} (the same settings always give the same result). Priority order as in the worklist: RPS, then low SPI in flood zones. Class cut-offs (60 and 80) are not changed.</p>
        </>
      )}
    </div>
  );
}
