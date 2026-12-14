// Decision-support calculations, all done in the browser from data the API already serves.
import { classify } from './api.js';

// ---------- formatting ----------
export const fmtMwk = (n) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  if (n >= 1e9) return `MK ${(n / 1e9).toFixed(1)}bn`;
  if (n >= 1e6) return `MK ${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `MK ${Math.round(n / 1e3)}k`;
  return `MK ${Math.round(n)}`;
};
export const fmtNum = (n) => (n === null || n === undefined ? '—' : Math.round(n).toLocaleString());

// ---------- checklist gaps ----------
const score = (w, v) => (w.kind === 'percent' ? Math.min(Math.max(Number(v) || 0, 0), 100) / 100 : v ? 1 : 0);

/**
 * What is missing at one facility, largest SPI gain first.
 * gain = SPI points the facility gains if this item is fully in place.
 */
export function gapsFor(checklist, answers) {
  if (!checklist?.length || !answers) return [];
  const total = checklist.reduce((s, w) => s + w.weight, 0);
  return checklist
    .map((w) => {
      const have = score(w, answers[w.indicator]);
      const missing = 1 - have;
      return {
        indicator: w.indicator, label: w.label, domain: w.domain, kind: w.kind, action: w.action || w.label,
        cost_source: w.cost_source || null, cost_date: w.cost_date || null,
        current: answers[w.indicator], missing,
        gain: Math.round((1000 * w.weight * missing) / total) / 10,
        cost: w.cost_mwk === null || w.cost_mwk === undefined ? null : Math.round(w.cost_mwk * missing),
      };
    })
    .filter((g) => g.missing > 0.001)
    .sort((a, b) => b.gain - a.gain);
}

// Same Risk Priority Score formula as the database view
export function rpsFor(p, spi, maxPeople) {
  if (spi === null || spi === undefined) return null;
  const people = maxPeople ? p.people_served / maxPeople : 0;
  const road = 1 + (0.5 * Math.min(p.dist_to_road_m || 0, 10000)) / 10000;
  return Math.round(10 * (100 * (p.flood_level / 3) * (1 - spi / 100) * people * road) / 1.5) / 10;
}

export function maxPeopleByType(features) {
  const m = {};
  (features || []).forEach(({ properties: p }) => { m[p.facility_type] = Math.max(m[p.facility_type] || 0, p.people_served); });
  return m;
}

/** What-if: SPI, class and RPS after applying fixes ({ indicator: newValue }). */
export function simulate(p, checklist, answers, fixes, maxPeople) {
  const next = { ...(answers || {}), ...fixes };
  const total = checklist.reduce((s, w) => s + w.weight, 0);
  const spi = total ? Math.round((1000 * checklist.reduce((s, w) => s + w.weight * score(w, next[w.indicator]), 0)) / total) / 10 : 0;
  const cost = checklist.reduce((s, w) => {
    if (!(w.indicator in fixes) || w.cost_mwk == null) return s;
    const added = Math.max(0, score(w, fixes[w.indicator]) - score(w, answers?.[w.indicator]));
    return s + w.cost_mwk * added;
  }, 0);
  return { spi, cls: classify(spi), rps: rpsFor(p, spi, maxPeople), cost: Math.round(cost) };
}

// ---------- unit cost sources ----------
export const COST_MAX_AGE_YEARS = 2; // prices older than this should be checked again

/** 'none' (no source recorded), 'old' (price older than COST_MAX_AGE_YEARS) or 'ok'. */
export function costStatus(item) {
  if (!item?.cost_source) return 'none';
  if (!item.cost_date) return 'ok';
  const ageYears = (Date.now() - new Date(`${item.cost_date}T00:00:00`).getTime()) / (365.25 * 864e5);
  return ageYears > COST_MAX_AGE_YEARS ? 'old' : 'ok';
}

/** How many distinct checklist items have a recorded source / an old price. items: anything with indicator + cost fields. */
export function costSourceSummary(items) {
  const m = new Map();
  (items || []).forEach((it) => { if (!m.has(it.indicator)) m.set(it.indicator, costStatus(it)); });
  const v = [...m.values()];
  return { total: v.length, sourced: v.filter((x) => x !== 'none').length, old: v.filter((x) => x === 'old').length, none: v.filter((x) => x === 'none').length };
}

// ---------- priority worklist ----------
export const EXPOSURE = [0.25, 0.5, 0.75, 1]; // weight by flood level 0..3

/**
 * Ranked worklist. Assessed facilities by RPS (then by low SPI in flood zones);
 * unassessed flood-zone facilities are flagged "assess first".
 */
export function worklist(features, checklists, answersById) {
  return (features || []).map(({ properties: p }) => {
    const gaps = gapsFor(checklists?.[p.facility_type], answersById?.[p.id]);
    const urgency = p.spi === null
      ? (p.flood_level ? 1000 + p.flood_level : -1)        // assess-first goes to its own group
      : (p.rps ?? 0) * 10 + (p.flood_level ? (100 - p.spi) / 100 : 0);
    return { p, gaps, urgency, gapCost: gaps.reduce((s, g) => s + (g.cost || 0), 0) };
  }).sort((a, b) => b.urgency - a.urgency);
}

// ---------- budget planning ----------
/**
 * Every costed gap at the assessed facilities that match the filters, with its preparedness benefit.
 * benefit = SPI gain x flood exposure x people served (relative within the facility type).
 */
function budgetPool(features, checklists, answersById, { district = 'all', type = 'all', floodOnly = false } = {}) {
  const maxP = maxPeopleByType(features);
  const pool = [];
  (features || []).forEach(({ properties: p }) => {
    if (p.spi === null) return;
    if (district !== 'all' && p.district !== district) return;
    if (type !== 'all' && p.facility_type !== type) return;
    if (floodOnly && !p.flood_level) return;
    const peopleRel = maxP[p.facility_type] ? p.people_served / maxP[p.facility_type] : 0;
    gapsFor(checklists?.[p.facility_type], answersById?.[p.id]).forEach((g) => {
      if (!g.cost) return;
      const benefit = g.gain * EXPOSURE[p.flood_level || 0] * (0.5 + 0.5 * peopleRel);
      pool.push({ ...g, facility: p, benefit, ratio: benefit / g.cost });
    });
  });
  return { pool, maxP };
}

// Take items in the given order, skipping any that no longer fit in the budget
function fill(items, budget) {
  const chosen = []; let spent = 0;
  for (const item of items) {
    if (spent + item.cost > budget) continue;
    chosen.push(item); spent += item.cost;
  }
  return chosen;
}

/** The effect of a set of funded actions: per facility, and in total. */
function planResult(chosen, maxP) {
  const byFacility = new Map();
  chosen.forEach((c) => {
    const e = byFacility.get(c.facility.id) || { p: c.facility, gain: 0, cost: 0, items: [] };
    e.gain += c.gain; e.cost += c.cost; e.items.push(c);
    byFacility.set(c.facility.id, e);
  });
  const facilities = [...byFacility.values()].map((e) => {
    const after = Math.min(100, Math.round((e.p.spi + e.gain) * 10) / 10);
    const max = maxP[e.p.facility_type];
    const riskBefore = rpsFor(e.p, e.p.spi, max) || 0;
    const riskAfter = rpsFor(e.p, after, max) || 0;
    return { ...e, before: e.p.spi, after, clsBefore: classify(e.p.spi), clsAfter: classify(after), riskReduced: Math.max(0, riskBefore - riskAfter) };
  }).sort((a, b) => b.gain - a.gain);
  const spent = chosen.reduce((s, c) => s + c.cost, 0);
  const outOfLow = facilities.filter((f) => f.clsBefore === 'low' && f.clsAfter !== 'low');
  // "People at risk" (as in district statistics): served by a Low-class facility in a medium or high flood zone
  const atRiskRemoved = outOfLow.filter((f) => f.p.flood_level >= 2).reduce((s, f) => s + f.p.people_served, 0);
  const spentInFloodZones = chosen.filter((c) => c.facility.flood_level >= 2).reduce((s, c) => s + c.cost, 0);
  return {
    chosen, spent, facilities,
    people: facilities.reduce((s, f) => s + f.p.people_served, 0),
    leavingLow: outOfLow.length,
    meanGain: facilities.length ? facilities.reduce((s, f) => s + (f.after - f.before), 0) / facilities.length : 0,
    riskReduced: Math.round(10 * facilities.reduce((s, f) => s + f.riskReduced, 0)) / 10,
    atRiskRemoved,
    floodShare: spent ? spentInFloodZones / spent : 0,
    costPerPerson: atRiskRemoved ? spent / atRiskRemoved : null,
  };
}

/**
 * Ways to share out the same budget. "safecom" is the recommended, risk-based plan; the others are common
 * practice, used to show what the risk-based method adds.
 */
export const STRATEGIES = {
  safecom: { label: 'SafeCom risk-based', short: 'Risk-based', help: 'Actions with the most preparedness per kwacha anywhere: SPI gain × flood exposure × people served, divided by cost.' },
  worst: { label: 'Worst prepared first', short: 'Worst first', help: 'Facilities with the lowest SPI are funded first, one facility at a time.' },
  largest: { label: 'Largest facilities first', short: 'Largest first', help: 'Facilities serving the most people are funded first, one facility at a time.' },
  even: { label: 'Spread evenly', short: 'Spread evenly', help: 'Every facility gets a turn: each funds one gap per round until the money runs out.' },
};

/**
 * The funded actions under a strategy. To keep the comparison fair, every strategy funds a facility's gaps in the
 * same order (best value per kwacha first); only the order in which facilities and actions are funded differs.
 */
function order(pool, strategy, budget) {
  const groups = new Map();
  pool.forEach((g) => { const l = groups.get(g.facility.id) || []; l.push(g); groups.set(g.facility.id, l); });
  groups.forEach((l) => l.sort((a, b) => b.ratio - a.ratio));
  const facilities = [...groups.values()];
  const byFacility = (cmp) => fill(facilities.sort((a, b) => cmp(a[0].facility, b[0].facility) || a[0].facility.id - b[0].facility.id).flat(), budget);
  if (strategy === 'worst') return byFacility((a, b) => a.spi - b.spi);
  if (strategy === 'largest') return byFacility((a, b) => b.people_served - a.people_served);
  if (strategy === 'even') {
    // Round robin: in each round every facility funds its next gap that still fits
    facilities.sort((a, b) => a[0].facility.id - b[0].facility.id);
    const chosen = []; const next = facilities.map(() => 0); let spent = 0; let added = true;
    while (added) {
      added = false;
      facilities.forEach((l, i) => {
        while (next[i] < l.length && spent + l[next[i]].cost > budget) next[i] += 1; // skip what no longer fits
        if (next[i] < l.length) { chosen.push(l[next[i]]); spent += l[next[i]].cost; next[i] += 1; added = true; }
      });
    }
    return chosen;
  }
  return fill([...pool].sort((a, b) => b.ratio - a.ratio), budget);
}

/**
 * Budget planner: choose the actions that give the most preparedness benefit per kwacha
 * (greedy by benefit / cost until the budget runs out, a standard knapsack heuristic), or follow another strategy.
 */
export function planBudget(features, checklists, answersById, budget, filters = {}, strategy = 'safecom') {
  const { pool, maxP } = budgetPool(features, checklists, answersById, filters);
  return { ...planResult(order(pool, strategy, budget), maxP), candidates: pool.length, strategy };
}

/** The same budget under every strategy, for comparison. */
export function compareStrategies(features, checklists, answersById, budget, filters = {}) {
  const { pool, maxP } = budgetPool(features, checklists, answersById, filters);
  return Object.keys(STRATEGIES).map((key) => ({ key, ...STRATEGIES[key], ...planResult(order(pool, key, budget), maxP) }));
}

// ---------- weight sensitivity ----------
// Seeded random numbers so a run can be repeated exactly (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ranks (1 = largest), ties get the average rank
function ranks(values) {
  const idx = values.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const r = new Array(values.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}
function spearman(a, b) {
  const n = a.length;
  if (n < 3) return null;
  const ra = ranks(a); const rb = ranks(b);
  const ma = (n + 1) / 2;
  let num = 0; let da = 0; let db = 0;
  for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - ma); da += (ra[i] - ma) ** 2; db += (rb[i] - ma) ** 2; }
  return da && db ? num / Math.sqrt(da * db) : null;
}

export const ROAD_COEF = 0.5; // accessibility factor in the RPS: A = 1 + 0.5 x min(road distance, 10 km) / 10 km

/**
 * Sensitivity of SPI classes and the priority list to the weights.
 * Monte Carlo: every checklist weight (per facility type) and the RPS road coefficient are multiplied by a random
 * factor in [1 - pct, 1 + pct]; SPI, class, RPS and the worklist order are recalculated; repeated `runs` times.
 * One at a time: each weight (and the road coefficient) is raised and lowered by pct on its own.
 * The priority order is the worklist's: RPS first, then low SPI in flood zones.
 */
export function sensitivity(features, checklists, answersById, { pct = 0.2, runs = 200, topN = 20, seed = 1 } = {}) {
  const maxP = maxPeopleByType(features);
  const facs = [];
  (features || []).forEach(({ properties: p }) => {
    const list = checklists?.[p.facility_type]; const a = answersById?.[p.id];
    if (p.spi === null || !list?.length || !a) return;
    facs.push({ p, type: p.facility_type, s: list.map((w) => score(w, a[w.indicator])) });
  });
  if (facs.length < 2) return null;
  const types = Object.keys(checklists || {});
  const baseW = Object.fromEntries(types.map((t) => [t, checklists[t].map((w) => w.weight)]));

  const evaluate = (W, roadCoef) => facs.map((f) => {
    const w = W[f.type]; let num = 0; let den = 0;
    for (let i = 0; i < w.length; i++) { num += w[i] * f.s[i]; den += w[i]; }
    const spi = den ? (100 * num) / den : 0;
    const p = f.p; const max = maxP[p.facility_type];
    const people = max ? p.people_served / max : 0;
    const road = 1 + (roadCoef * Math.min(p.dist_to_road_m || 0, 10000)) / 10000;
    const rps = (100 * (p.flood_level / 3) * (1 - spi / 100) * people * road) / 1.5;
    return { spi, cls: classify(Math.round(spi * 10) / 10), urgency: rps * 10 + (p.flood_level ? (100 - spi) / 100 : 0), rps };
  });
  const topOf = (res) => {
    const order = res.map((r, i) => i).sort((x, y) => res[y].urgency - res[x].urgency || x - y);
    return order.slice(0, Math.min(topN, order.length));
  };

  const base = evaluate(baseW, ROAD_COEF);
  const baseTop = topOf(base); const baseTopSet = new Set(baseTop);
  const n = facs.length; const N = baseTop.length;
  const flooded = facs.map((f, i) => (f.p.flood_level > 0 ? i : -1)).filter((i) => i >= 0);
  const compare = (res) => {
    const top = topOf(res);
    const kept = top.filter((i) => baseTopSet.has(i)).length / N;
    const changed = res.filter((r, i) => r.cls !== base[i].cls).length;
    const rho = flooded.length >= 3 ? spearman(flooded.map((i) => base[i].urgency), flooded.map((i) => res[i].urgency)) : null;
    return { top, kept, changed, rho };
  };

  // Monte Carlo
  const rand = rng(seed);
  const inTop = new Array(n).fill(0); const sameClass = new Array(n).fill(0);
  const kept = []; const changed = []; const rhos = [];
  for (let r = 0; r < runs; r++) {
    const W = Object.fromEntries(types.map((t) => [t, baseW[t].map((w) => w * (1 + (2 * rand() - 1) * pct))]));
    const res = evaluate(W, ROAD_COEF * (1 + (2 * rand() - 1) * pct));
    const c = compare(res);
    c.top.forEach((i) => { inTop[i] += 1; });
    res.forEach((x, i) => { if (x.cls === base[i].cls) sameClass[i] += 1; });
    kept.push(c.kept); changed.push(c.changed / n); if (c.rho !== null) rhos.push(c.rho);
  }
  const mean = (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : null);
  const pctile = (v, q) => { if (!v.length) return null; const s = [...v].sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]; };

  // One at a time
  const indicators = new Map();
  types.forEach((t) => checklists[t].forEach((w, i) => {
    const e = indicators.get(w.indicator) || { indicator: w.indicator, label: w.label, at: [] };
    e.at.push([t, i]); indicators.set(w.indicator, e);
  }));
  const oneAtATime = [...indicators.values()].map((e) => {
    const effect = (factor) => {
      const W = Object.fromEntries(types.map((t) => [t, [...baseW[t]]]));
      e.at.forEach(([t, i]) => { W[t][i] *= factor; });
      const res = evaluate(W, ROAD_COEF);
      const c = compare(res);
      const dSpi = mean(res.map((x, i) => Math.abs(x.spi - base[i].spi)));
      return { kept: c.kept, changed: c.changed, dSpi };
    };
    return { indicator: e.indicator, label: e.label, up: effect(1 + pct), down: effect(1 - pct) };
  });
  const roadEffect = (factor) => { const c = compare(evaluate(baseW, ROAD_COEF * factor)); return { kept: c.kept, changed: c.changed, dSpi: 0 }; };
  oneAtATime.push({ indicator: 'road_coef', label: 'Road distance factor in the RPS', up: roadEffect(1 + pct), down: roadEffect(1 - pct) });
  oneAtATime.sort((a, b) => (Math.min(a.up.kept, a.down.kept) - Math.min(b.up.kept, b.down.kept))
    || (Math.max(b.up.changed, b.down.changed) - Math.max(a.up.changed, a.down.changed)));

  return {
    n, N, runs, pct, seed, floodedN: flooded.length,
    kept: { mean: mean(kept), min: Math.min(...kept), p5: pctile(kept, 0.05) },
    classChange: { mean: mean(changed), max: Math.max(...changed) },
    rho: rhos.length ? { mean: mean(rhos), min: Math.min(...rhos) } : null,
    top: baseTop.map((i, k) => ({ rank: k + 1, p: facs[i].p, spi: base[i].spi, rps: base[i].rps, cls: base[i].cls, freqTop: inTop[i] / runs, classStable: sameClass[i] / runs })),
    alwaysTop: baseTop.filter((i) => inTop[i] / runs >= 0.95).length,
    unstableClass: sameClass.filter((x) => x / runs < 0.5).length,
    oneAtATime,
  };
}

// ---------- gap heatmap ----------
/** rows: district -> { n, lacking: { indicator: count } } over assessed facilities. */
export function gapMatrix(features, checklists, answersById, { type = 'all' } = {}) {
  const items = new Map(); // indicator -> label (core items first by sort order)
  const rows = new Map();
  (features || []).forEach(({ properties: p }) => {
    if (type !== 'all' && p.facility_type !== type) return;
    const a = answersById?.[p.id];
    if (!a) return;
    const list = checklists?.[p.facility_type] || [];
    const r = rows.get(p.district) || { district: p.district, n: 0, counts: {}, lacking: {} };
    r.n += 1;
    list.forEach((w) => {
      if (!items.has(w.indicator) || (type === 'all' && w.indicator === 'staff_trained_pct')) {
        items.set(w.indicator, { indicator: w.indicator, label: type === 'all' && w.indicator === 'staff_trained_pct' ? 'Staff trained (≥50%)' : w.label, sort: w.sort_order, n: 0 });
      }
      r.counts[w.indicator] = (r.counts[w.indicator] || 0) + 1;
      if (score(w, a[w.indicator]) < 0.5) r.lacking[w.indicator] = (r.lacking[w.indicator] || 0) + 1;
    });
    rows.set(p.district, r);
  });
  // All types together: only the shared (core) items, so the columns compare like with like
  const typeCount = {};
  Object.values(checklists || {}).forEach((list) => list.forEach((w) => { typeCount[w.indicator] = (typeCount[w.indicator] || 0) + 1; }));
  const minTypes = type === 'all' ? Math.max(1, Object.keys(checklists || {}).length - 2) : 0;
  const cols = [...items.values()].filter((c) => (typeCount[c.indicator] || 0) >= minTypes)
    .sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label));
  const out = [...rows.values()].map((r) => {
    const pct = Object.fromEntries(cols.map((c) => [c.indicator, r.counts[c.indicator] ? (r.lacking[c.indicator] || 0) / r.counts[c.indicator] : null]));
    const vals = Object.values(pct).filter((v) => v !== null);
    return { ...r, pct, mean: vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0 };
  }).sort((a, b) => b.mean - a.mean);
  const colPct = Object.fromEntries(cols.map((c) => {
    const n = out.reduce((s, r) => s + (r.counts[c.indicator] || 0), 0);
    const l = out.reduce((s, r) => s + (r.lacking[c.indicator] || 0), 0);
    return [c.indicator, n ? l / n : null];
  }));
  return { cols, rows: out, colPct };
}

// ---------- geometry ----------
const R = 6371; // km
export function distKm(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad; const dLon = (lon2 - lon1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
export const latLon = (f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]];

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Point [lon, lat] in a GeoJSON Polygon / MultiPolygon geometry (holes respected). */
export function pointInGeometry(lon, lat, g) {
  if (!g) return false;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.some((rings) => inRing(lon, lat, rings[0]) && !rings.slice(1).some((h) => inRing(lon, lat, h)));
}

/** A circle as a GeoJSON polygon (for "around a point" scenarios). */
export function circlePolygon(lat, lon, km, steps = 64) {
  const ring = [];
  for (let i = 0; i <= steps; i++) {
    const t = (2 * Math.PI * i) / steps;
    const dLat = (km / R) * Math.cos(t) * (180 / Math.PI);
    const dLon = ((km / R) * Math.sin(t) * (180 / Math.PI)) / Math.cos((lat * Math.PI) / 180);
    ring.push([lon + dLon, lat + dLat]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

// ---------- hotspots (Getis-Ord Gi*) ----------
/**
 * Gi* z-scores for a value over points within a fixed distance band (binary weights, self included).
 * Negative z = cluster of LOW values (cold spot); positive = cluster of HIGH values (hot spot).
 */
export function giStar(points, bandKm) {
  const n = points.length;
  if (n < 3) return points.map(() => ({ z: 0, neighbours: 0 }));
  const xs = points.map((p) => p.value);
  const mean = xs.reduce((s, v) => s + v, 0) / n;
  const s = Math.sqrt(xs.reduce((acc, v) => acc + v * v, 0) / n - mean * mean);
  return points.map((pi) => {
    let wSum = 0; let wx = 0;
    for (const pj of points) {
      // quick reject on latitude before the exact distance
      if (Math.abs(pi.lat - pj.lat) * 111 > bandKm) continue;
      if (distKm(pi.lat, pi.lon, pj.lat, pj.lon) <= bandKm) { wSum += 1; wx += pj.value; }
    }
    const denom = s * Math.sqrt((n * wSum - wSum * wSum) / (n - 1));
    return { z: denom > 0 ? (wx - mean * wSum) / denom : 0, neighbours: wSum - 1 };
  });
}
export function hotspotClass(z) {
  const a = Math.abs(z);
  const conf = a >= 2.576 ? 99 : a >= 1.96 ? 95 : a >= 1.645 ? 90 : 0;
  return { conf, kind: conf ? (z < 0 ? 'cold' : 'hot') : 'none' };
}
export const HOTSPOT_STYLE = {
  'cold-99': { color: '#991b1b', label: 'Low-preparedness cluster (99%)' },
  'cold-95': { color: '#dc2626', label: 'Low-preparedness cluster (95%)' },
  'cold-90': { color: '#f87171', label: 'Low-preparedness cluster (90%)' },
  none: { color: '#d1d5db', label: 'No significant cluster' },
  'hot-90': { color: '#86efac', label: 'High-preparedness cluster (90%)' },
  'hot-95': { color: '#22c55e', label: 'High-preparedness cluster (95%)' },
  'hot-99': { color: '#15803d', label: 'High-preparedness cluster (99%)' },
};

// ---------- flood history (confirmed records of past floods) ----------
// SafeCom is not an early warning system: records describe floods that HAVE happened,
// and are used to check the hazard map and to plan, never to warn.
export const HISTORY_KM = 0.5; // a record this close to a facility counts as flooding at it

const confirmed = (records) => (records?.features || []).filter((r) => ['verified', 'resolved'].includes(r.properties.status));

/** Map facility id -> { count, last, maxDepth, events } from confirmed records linked to it or within HISTORY_KM. */
export function facilityFloodHistory(features, records) {
  const out = new Map();
  const recs = confirmed(records);
  if (!recs.length) return out;
  (features || []).forEach((f) => {
    const id = f.properties.id;
    const [lat, lon] = latLon(f);
    const hits = recs.filter((r) => {
      if (r.properties.facility_id === id) return true;
      const [rl, ro] = latLon(r);
      return Math.abs(rl - lat) < 0.01 && distKm(lat, lon, rl, ro) <= HISTORY_KM;
    });
    if (!hits.length) return;
    const dates = hits.map((r) => r.properties.observed_at).sort();
    out.set(id, {
      count: hits.length,
      last: dates[dates.length - 1],
      maxDepth: hits.reduce((m, r) => ((DEPTH[r.properties.depth]?.level || 0) > (DEPTH[m]?.level || 0) ? r.properties.depth : m), null),
      events: [...new Set(hits.map((r) => r.properties.event_name).filter(Boolean))],
    });
  });
  return out;
}

/**
 * Hazard map check: where recorded floods disagree with the mapped flood zones.
 *  - outside: confirmed records that fall outside every mapped zone (the map may be missing these areas)
 *  - unmappedFacilities: facilities with a flood history but mapped as outside flood zones
 */
export function hazardCheck(features, records, hazards, history) {
  const zones = (hazards?.features || []).map((z) => z.geometry);
  const recs = confirmed(records);
  const outside = recs.filter((r) => {
    const [lon, lat] = r.geometry.coordinates;
    return !zones.some((g) => pointInGeometry(lon, lat, g));
  });
  const unmappedFacilities = (features || []).filter((f) => history?.has(f.properties.id) && !f.properties.flood_level);
  return { total: recs.length, outside, inside: recs.length - outside.length, unmappedFacilities };
}

export const DEPTH = {
  ankle: { label: 'Ankle deep', short: 'Ankle', level: 1, color: '#60a5fa' },
  knee: { label: 'Knee deep', short: 'Knee', level: 2, color: '#3b82f6' },
  waist: { label: 'Waist deep', short: 'Waist', level: 3, color: '#1d4ed8' },
  above_waist: { label: 'Above the waist', short: 'Above waist', level: 4, color: '#1e3a8a' },
};
export const AFFECTED = {
  homes: 'Homes', road: 'Road', bridge: 'Bridge', crops: 'Crops', facility: 'School, clinic or other facility',
  livestock: 'Livestock', water_point: 'Water point',
};

// ---------- CSV download ----------
export function downloadCsv(filename, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v) => (v === null || v === undefined ? '' : `"${String(v).replace(/"/g, '""')}"`);
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
