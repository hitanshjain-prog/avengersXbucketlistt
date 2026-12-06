// Ready-made plans for the step-by-step guide: combines a destination's activities into
// one-day plans that fit the date, group size, budget and live seats, then orders them
// from the cheapest to the most thrilling.
import { DESTINATIONS, PLACE_ACTS } from '../data/places.js';
import { ACTIVITIES } from '../data/catalog.js';

const THRILL = { bungee: 5, paragliding: 4, scuba: 4, swing: 4, balloon: 3, rafting: 3, atv: 3, parasailing: 3, jetski: 3, zipline: 3, safari: 3, kayak: 2, cycle: 1, camp: 1, cruise: 1, yoga: 1, skydiving: 5, flyboard: 4, banana: 2, skycycle: 2, tuktuk: 1, village: 1, craft: 1, boating: 1, trek: 1, heritage: 1, birding: 1 };

// Rishikesh uses the full trip planner; these are its everyday bookable activities
const RISHI = [
  ['raft9', '🚣', 600, 2], ['raft16', '🚣', 1000, 3], ['bungee', '🤸', 3500, 5], ['swing', '🎢', 3000, 4], ['kayak', '🛶', 1500, 2], ['camp', '🏕️', 800, 1], ['yoga', '🧘', 400, 1],
];

export function guideActs(place) {
  if (place === 'rishikesh') {
    return RISHI.filter(([k]) => ACTIVITIES[k]).map(([k, emoji, p, thrill]) => {
      const a = ACTIVITIES[k];
      return { key: k, place, emoji, name: a.name.split(' · ')[0], sub: a.name.split(' · ')[1] || '', p, d: a.d, sl: a.sl, cap: 12, thrill, cat: a.cat, age: a.age, wt: a.wt };
    });
  }
  return Object.entries(PLACE_ACTS).filter(([, a]) => a.place === place).map(([k, a]) => ({
    key: k, place, emoji: a.emoji, name: a.name.split(' · ')[0], sub: a.name.split(' · ')[1] || '', p: a.p, d: a.d, sl: a.sl, cap: a.cap, thrill: THRILL[a.cat] ?? 2, cat: a.cat, age: a.age, wt: a.wt, meet: a.meet,
  }));
}

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fmt = (t) => { const m = toMin(t); const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };

function seatsLeft(inv, k, day, t) {
  if (!inv || !Object.keys(inv).length) return 99; // couldn't load seats: don't block
  const s = inv[`${k}|${day}|${t}`];
  return s ? s.capacity - s.held : 0;
}

// Give each activity a start time on the day, with an hour between them for travel
function schedule(acts, day, size, inv) {
  const sorted = [...acts].sort((a, b) => toMin(a.sl[0]) - toMin(b.sl[0]));
  const out = [];
  const go = (i, freeAt) => {
    if (i === sorted.length) return true;
    const a = sorted[i];
    for (const t of a.sl) {
      if (toMin(t) < freeAt) continue;
      const left = seatsLeft(inv, a.key, day, t);
      if (left < size) continue;
      out.push({ ...a, time: t, left });
      if (go(i + 1, toMin(t) + Math.min(a.d, 360) + 60)) return true;
      out.pop();
    }
    return false;
  };
  return go(0, 0) ? out : null;
}

function combos(list, max) {
  const out = [];
  const rec = (start, cur) => {
    if (cur.length) out.push([...cur]);
    if (cur.length === max) return;
    for (let i = start; i < list.length; i++) { cur.push(list[i]); rec(i + 1, cur); cur.pop(); }
  };
  rec(0, []);
  return out;
}

const LABELS = ['💸 Cheapest', '👌 Best value', '🔥 More thrill', '🔥 Even more thrill'];

// Plans for one place, ordered cheapest → most thrilling
export function plansFor(place, { day, size, budget, picks = [], inv }) {
  const acts = guideActs(place);
  const all = [];
  for (const c of combos(acts, 3)) {
    // only one rafting stretch per day
    if (c.filter((a) => a.cat === 'rafting').length > 1) continue;
    const per = c.reduce((s, a) => s + a.p, 0);
    if (budget && per > budget) continue;
    const items = schedule(c, day, size, inv);
    if (!items) continue;
    const thrill = c.reduce((s, a) => s + a.thrill, 0);
    const hits = picks.length ? c.filter((a) => picks.includes(a.key)).length : 0;
    all.push({ place, day, size, items, per, total: per * size, thrill, hits, exact: picks.length > 0 && hits === picks.length && c.length === picks.length });
  }
  if (!all.length) return [];
  // If they picked activities, keep plans with at least one of them
  const pool = picks.length && all.some((p) => p.hits) ? all.filter((p) => p.hits) : all;
  pool.sort((a, b) => a.per - b.per || b.thrill - a.thrill);
  // A ladder: start at the cheapest, each next plan more thrilling than the last
  const ladder = [pool[0]];
  for (const p of pool) if (p.thrill > ladder[ladder.length - 1].thrill) ladder.push(p);
  let out = ladder.length > 5 ? [ladder[0], ...pickSpread(ladder.slice(1, -1), 3), ladder[ladder.length - 1]] : ladder;
  // Always include exactly what they picked, if it fits
  const exact = pool.find((p) => p.exact);
  if (exact && !out.includes(exact)) out = [...out, exact].sort((a, b) => a.per - b.per || a.thrill - b.thrill);
  return out.map((p, i) => ({ ...p, label: p.exact ? '🎯 Exactly what you picked' : i === out.length - 1 && out.length > 1 ? '⚡ Max adrenaline' : LABELS[Math.min(i, 3)] }));
}

function pickSpread(arr, n) {
  if (arr.length <= n) return arr;
  return Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]);
}

// Best two plans (cheapest and most thrilling) in every other destination, for "show me other places"
export function otherPlaces(place, opts) {
  return Object.keys(DESTINATIONS).filter((p) => p !== place).map((p) => {
    const list = plansFor(p, { ...opts, picks: [] });
    if (!list.length) return null;
    const pick = list.length > 1 ? [list[0], list[list.length - 1]] : [list[0]];
    return { place: p, plans: pick };
  }).filter(Boolean);
}
