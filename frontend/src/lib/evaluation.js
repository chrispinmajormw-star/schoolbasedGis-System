// Evaluation with users: questionnaire items, scoring and usage logging.
import { api } from './api.js';

// System Usability Scale (Brooke, 1996), with "the system" replaced by "SafeCom". Odd items positive, even negative.
export const SUS_ITEMS = [
  'I think that I would like to use SafeCom frequently.',
  'I found SafeCom unnecessarily complex.',
  'I thought SafeCom was easy to use.',
  'I think that I would need the support of a technical person to be able to use SafeCom.',
  'I found the various functions in SafeCom were well integrated.',
  'I thought there was too much inconsistency in SafeCom.',
  'I would imagine that most people would learn to use SafeCom very quickly.',
  'I found SafeCom very cumbersome to use.',
  'I felt very confident using SafeCom.',
  'I needed to learn a lot of things before I could get going with SafeCom.',
];

// Does SafeCom help with decisions? (1 = strongly disagree ... 5 = strongly agree)
export const USEFULNESS_ITEMS = [
  ['u1', 'SafeCom helps me see which facilities need support first.'],
  ['u2', 'The budget planner helps me decide how to use limited funds.'],
  ['u3', 'The flood information helps me understand which facilities are at risk.'],
  ['u4', 'The district brief and reports are useful for planning meetings.'],
  ['u5', 'I trust the information shown in SafeCom.'],
  ['u6', 'I would use SafeCom in my regular planning work.'],
];

export const RESPONDENTS = [
  ['district_council', 'District council / Civil Protection Committee'],
  ['education_office', 'Education office'],
  ['health_office', 'Health office'],
  ['dodma', 'DoDMA'],
  ['ngo', 'NGO or development partner'],
  ['facility_staff', 'Facility head or staff'],
  ['community', 'Community member or committee'],
  ['researcher', 'Researcher or student'],
  ['other', 'Other'],
];

export const LIKERT = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];

/** SUS score 0-100 from ten 1-5 answers. */
export const susScore = (a) => 2.5 * a.reduce((s, v, i) => s + (i % 2 === 0 ? v - 1 : 5 - v), 0);

/** Interpretation against the usual benchmark (average SUS = 68; Sauro & Lewis grades). */
export function susGrade(score) {
  if (score === null || score === undefined) return null;
  if (score >= 80.3) return { label: 'Excellent', grade: 'A', tone: 'green' };
  if (score >= 68) return { label: 'Good (above average)', grade: 'B–C', tone: 'green' };
  if (score >= 51) return { label: 'Below average', grade: 'D', tone: 'amber' };
  return { label: 'Poor', grade: 'F', tone: 'red' };
}

// Record which page or tab is opened (once per minute per page), for the usage summary. Never shows errors.
const last = new Map();
export function logUsage(event) {
  const now = Date.now();
  if (now - (last.get(event) || 0) < 60000) return;
  last.set(event, now);
  api.logUsage(event).catch(() => {});
}
