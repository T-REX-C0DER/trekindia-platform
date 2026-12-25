import { query } from '../config/database.js';
import { calculateTierCost } from './costIntelligenceService.js';

const windows = [[1, 2], [3, 5], [6, 9], [10, Infinity]];
const seasons = [[], [4, 5, 6], [7, 8], [9, 10, 11], [12, 1, 2, 3]];
const budgets = [[0, 5000], [5000, 15000], [15000, 30000], [30000, Infinity]];
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

export function inSeason(label, season) {
  if (!season || /year.round|all year/i.test(label)) return true;
  if (/monsoon/i.test(label) && season === 2) return true;
  return String(label).toLowerCase().split(/,|&| and /).some(range => {
    const [start, end = start] = range.trim().split(/\s*(?:-|–|to)\s*/).map(m => months.indexOf(m.slice(0, 3)) + 1);
    if (!start || !end) return false;
    return seasons[season].some(m => start <= end ? m >= start && m <= end : m >= start || m <= end);
  });
}

export async function recommendTreks(params) {
  const { difficulty, state = '' } = params;
  const keys = ['duration', 'season', 'budget', 'experience', 'fitness'];
  const indices = keys.map(key => Number(params[key]));
  if (indices.some((n, i) => !Number.isInteger(n) || n < 0 || n >= [4, 5, 4, 5, 3][i])
      || typeof state !== 'string' || typeof difficulty !== 'string') {
    throw Object.assign(new Error('Invalid planner selections.'), { statusCode: 400 });
  }
  const [duration, season, budget, experience, fitness] = indices;
  const [minDays, maxDays] = windows[duration];
  const [minPrice, maxPrice] = budgets[budget];
  const { rows } = await query(`SELECT t.trek_id, t.trek_name AS name, t.slug, t.difficulty,
    t.best_time, t.duration_label, t.duration_hours, t.distance_km, t.rating, t.entry_fee,
    t.permit_required, s.state_name AS state FROM treks t JOIN states s USING (state_id)
    WHERE t.status = 'active' AND t.difficulty = $1 AND ($2 = '' OR s.state_name = $2)
    ORDER BY t.rating DESC NULLS LAST, t.trek_id`, [difficulty, state]);

  // Region, difficulty, days and season are hard filters. Rank by estimated cost
  // and daily distance, never implying that the user is medically fit for the trail.
  const matches = [];
  for (const trek of rows) {
    const days = parseInt(trek.duration_label, 10) || (trek.duration_label === 'Half Day' ? 1 : Math.ceil(trek.duration_hours / 8));
    if (!days || days < minDays || days > maxDays || !inSeason(trek.best_time, season)) continue;
    const tier = ['budget', 'standard', 'comfortable', 'comfortable'][budget];
    const estimate = calculateTierCost({ trek, durationDays: days, groupSize: 1, tier }).per_person_inr;
    const withinBudget = estimate >= minPrice && estimate < maxPrice;
    const distance = Number(trek.distance_km) / days;
    const target = 4 + experience * 1.5 + fitness * 3;
    const score = (withinBudget ? 10 : 0) + Number(trek.rating || 0) - (distance ? Math.abs(distance - target) / 10 : 2);
    matches.push({ ...trek, days, estimate, withinBudget, score });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}
