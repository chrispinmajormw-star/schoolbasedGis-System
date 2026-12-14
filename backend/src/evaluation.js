// Evaluation with users: a feedback questionnaire (System Usability Scale + decision usefulness) and a log of which
// parts of SafeCom are opened. Used for the pilot evaluation; administrators see the summary.

export const SUS_ITEMS = 10;
export const USEFULNESS = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
export const RESPONDENTS = ['district_council', 'education_office', 'health_office', 'dodma', 'ngo', 'facility_staff', 'community', 'researcher', 'other'];
// Pages and tabs that may be logged
const EVENT = /^(map|dashboard|my-facility|priorities|scenario|analysis|history|actions|brief|about|help|settings|feedback|admin-[a-z]+)(:[a-z-]+)?$/;

/** SUS score 0-100: odd items (positive) score - 1, even items (negative) 5 - score, total x 2.5 */
export const susScore = (a) => 2.5 * a.reduce((s, v, i) => s + (i % 2 === 0 ? v - 1 : 5 - v), 0);

export function registerEvaluation(app, { pool, handle, fail, adminOnly, optionalUser, clip }) {
  const limits = new Map();
  const limit = (key, max, windowMs, message) => {
    const now = Date.now();
    const list = (limits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) fail(429, message);
    list.push(now); limits.set(key, list);
  };
  const missing = (e) => {
    if (e.code === '42P01') fail(400, 'Run database/migration_010_evaluation.sql in Supabase first.');
    throw e;
  };
  const range = (q) => {
    const d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
    return [d(q.from), d(q.to)];
  };

  // Anyone can answer the questionnaire (pilot users may not have an account)
  app.post('/api/feedback', optionalUser, handle(async (req, res) => {
    const b = req.body || {};
    if (b.website) fail(400, 'Invalid request'); // honeypot
    limit(`fb:${req.ip}`, 5, 60 * 60 * 1000, 'Thank you, we already have your answers. Please try again later.');
    const sus = Array.isArray(b.sus) ? b.sus.map(Number) : [];
    if (sus.length !== SUS_ITEMS || sus.some((v) => !Number.isInteger(v) || v < 1 || v > 5)) fail(400, 'Please answer all 10 usability statements.');
    const usefulness = {};
    USEFULNESS.forEach((k) => {
      const v = Number(b.usefulness?.[k]);
      if (Number.isInteger(v) && v >= 1 && v <= 5) usefulness[k] = v;
    });
    const respondent = RESPONDENTS.includes(b.respondent) ? b.respondent : null;
    try {
      await pool.query(
        `INSERT INTO feedback (user_id, user_role, respondent, district, sus, sus_score, usefulness, most_useful, improve)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [req.user?.id || null, req.user?.role || 'guest', respondent, clip(b.district, 80), sus, susScore(sus), usefulness,
          clip(b.most_useful, 1000), clip(b.improve, 1000)]);
    } catch (e) { missing(e); }
    res.status(201).json({ ok: true, sus_score: susScore(sus) });
  }));

  app.get('/api/feedback', ...adminOnly, handle(async (req, res) => {
    const [from, to] = range(req.query);
    try {
      const { rows } = await pool.query(
        `SELECT id, user_role, respondent, district, sus, sus_score::float AS sus_score, usefulness, most_useful, improve,
                to_char(created_at, 'YYYY-MM-DD') AS date
           FROM feedback
          WHERE ($1::date IS NULL OR created_at >= $1::date) AND ($2::date IS NULL OR created_at < $2::date + 1)
          ORDER BY created_at DESC`, [from, to]);
      res.json(rows);
    } catch (e) { missing(e); }
  }));

  // Which page or tab was opened. Never fails the page: errors are ignored.
  app.post('/api/usage', optionalUser, handle(async (req, res) => {
    const event = String(req.body?.event || '');
    if (!EVENT.test(event)) return res.json({ ok: false });
    try { limit(`use:${req.ip}`, 600, 60 * 60 * 1000, 'Too many'); } catch { return res.json({ ok: false }); }
    await pool.query('INSERT INTO usage_events (user_id, user_role, event) VALUES ($1, $2, $3)', [req.user?.id || null, req.user?.role || 'guest', event])
      .catch(() => {});
    res.json({ ok: true });
  }));

  // Usage and activity in a period, for the evaluation report
  app.get('/api/evaluation', ...adminOnly, handle(async (req, res) => {
    const [from, to] = range(req.query);
    const admins = req.query.admins === '1';
    const p = [from, to];
    const inRange = (col) => `($1::date IS NULL OR ${col} >= $1::date) AND ($2::date IS NULL OR ${col} < $2::date + 1)`;
    let usage;
    try {
      const role = admins ? 'TRUE' : "user_role <> 'admin'";
      const [byEvent, byWeek, people] = await Promise.all([
        pool.query(`SELECT event, COUNT(*)::int AS n, COUNT(DISTINCT user_id)::int AS users FROM usage_events
                     WHERE ${inRange('created_at')} AND ${role} GROUP BY event ORDER BY n DESC`, p),
        pool.query(`SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week, COUNT(*)::int AS n,
                           COUNT(DISTINCT user_id)::int AS users FROM usage_events
                     WHERE ${inRange('created_at')} AND ${role} GROUP BY 1 ORDER BY 1`, p),
        pool.query(`SELECT user_role, COUNT(DISTINCT user_id)::int AS users, COUNT(*)::int AS events FROM usage_events
                     WHERE ${inRange('created_at')} AND ${role} GROUP BY 1`, p),
      ]);
      usage = { byEvent: byEvent.rows, byWeek: byWeek.rows, byRole: people.rows };
    } catch (e) {
      if (e.code !== '42P01') throw e;
      usage = null;
    }
    const { rows: [activity] } = await pool.query(`
      SELECT (SELECT COUNT(*) FROM assessments WHERE ${inRange('created_at')})::int AS assessments,
             (SELECT COUNT(DISTINCT facility_id) FROM assessments WHERE ${inRange('created_at')})::int AS facilities_assessed,
             (SELECT COUNT(*) FROM facilities WHERE updated_at IS NOT NULL AND ${inRange('updated_at')})::int AS facilities_updated,
             (SELECT COUNT(*) FROM actions WHERE ${inRange('created_at')})::int AS actions_created,
             (SELECT COUNT(*) FROM actions WHERE notes LIKE 'From budget plan%' AND ${inRange('created_at')})::int AS actions_from_budget,
             (SELECT COUNT(*) FROM actions WHERE completed_at IS NOT NULL AND ${inRange('completed_at')})::int AS actions_completed,
             (SELECT COUNT(*) FROM flood_reports WHERE ${inRange('created_at')})::int AS flood_records,
             (SELECT COUNT(*) FROM profiles WHERE ${inRange('created_at')})::int AS new_accounts`, p);
    res.json({ from, to, admins, usage, activity });
  }));
}
