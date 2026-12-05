import { ACTIVITIES, OPTIONS, ORDER, ORIGINS, PLACES, STAYS, drive } from '../data/catalog.js';

export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const fmtTime = (x) => {
  x = Math.round(x); let h = Math.floor(x / 60); const mi = x % 60; const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12; return `${h}:${String(mi).padStart(2, '0')} ${ap}`;
};
export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const shortName = (k) => ACTIVITIES[k].name.split(' ·')[0];

// Price per person, with video if the group wants it
export const allIn = (o, wantVid) => o.p + (wantVid && o.vid ? o.vid : 0);

export function defaultChoice(k, pref, wantVid) {
  const L = OPTIONS[k]; let best = 0;
  L.forEach((o, i) => {
    if (pref === 'cheap' ? allIn(o, wantVid) < allIn(L[best], wantVid) : L[best].op !== 'own' && o.op === 'own') best = i;
  });
  return best;
}
export const choiceIndex = (k, s) => (OPTIONS[k] ? s.choice[k] ?? defaultChoice(k, s.pref, s.wantVid) : 0);
// The activity with the chosen operator option merged in
export const activity = (k, s) => (OPTIONS[k] ? { ...ACTIVITIES[k], ...OPTIONS[k][choiceIndex(k, s)] } : ACTIVITIES[k]);

export function wantedActivities(s) {
  const out = [];
  for (const id of ORDER) {
    const k = id === 'RAFT' ? s.stretch : id;
    if (s.interests.includes(ACTIVITIES[k].cat) && !s.removed.includes(k)) out.push(k);
  }
  return out;
}

function scheduleDay(info, ids, s) {
  const items = ids.slice().sort((a, b) => toMin((activity(a, s).sl || activity(a, s).win)[0]) - toMin((activity(b, s).sl || activity(b, s).win)[0]));
  let cur = info.start, loc = info.stay, heavy = 0, load = 0;
  const out = [];
  for (const k of items) {
    const a = activity(k, s);
    heavy += a.heavy ? 1 : 0; load += a.heavy || a.medium ? 1 : 0;
    if (heavy > 1 || load > 2) return null;
    const t = drive(loc, a.s), earliest = cur + t;
    let start;
    if (a.sl) { start = a.sl.map(toMin).find((x) => x >= earliest && !(s.isFull && s.isFull(k, info.date, x))); if (start == null) return null; } // skip sold-out slots
    else { start = Math.max(earliest, toMin(a.win[0])); if (start > toMin(a.win[1])) return null; }
    if (start + a.d > info.end) return null;
    if (t) out.push({ type: 'drive', start: start - t, mins: t, from: loc, to: a.s });
    out.push({ type: 'act', k, start, end: start + a.d });
    cur = start + a.d; loc = a.e;
  }
  const back = drive(loc, info.stay);
  if (cur + back > info.end + (info.last ? 0 : 60)) return null;
  if (back) out.push({ type: 'drive', start: cur, mins: back, from: loc, to: info.stay, home: true });
  for (let i = 1; i < out.length; i++) {
    const p = out[i - 1], n = out[i], pEnd = p.type === 'drive' ? p.start + p.mins : p.end;
    if (pEnd <= 14 * 60 && n.start - pEnd >= 50 && n.start >= 12.5 * 60) { out.splice(i, 0, { type: 'lunch', start: Math.max(pEnd, 12.5 * 60) }); break; }
  }
  return out;
}

export function buildPlan(s) {
  const N = Math.max(1, Math.min(7, +s.days || 1)), origin = ORIGINS[s.origin] || ORIGINS.other;
  const arrival = toMin(s.leave || '06:00') + origin.mins + drive('tapovan', s.stay) + 30;
  const dep = toMin(s.depart || '15:00');
  const [y, mo, d] = s.start.split('-').map(Number);
  const days = [...Array(N)].map((_, i) => ({
    i, date: new Date(y, mo - 1, d + i), stay: s.stay, start: i ? 4.5 * 60 : arrival,
    end: i === N - 1 ? dep - 30 : 21.5 * 60, last: i === N - 1, ids: [], timeline: [],
  }));
  if (N === 1) days[0].end = dep - 30;
  // Same-day trips: nothing earlier than an hour from now
  const now = new Date();
  if (days[0].date.toDateString() === now.toDateString()) days[0].start = Math.max(days[0].start, now.getHours() * 60 + now.getMinutes() + 60);
  const unplaced = [];
  for (const k of wantedActivities(s)) {
    const a = activity(k, s);
    const cands = days.filter((x) => !(a.river && s.closed.includes(x.i))).map((x) => {
      let sc = x.ids.length * 3;
      if (x.i === 0) sc += a.heavy || a.medium ? 20 : 4;
      if (x.last) sc += a.heavy || a.medium ? 20 : 4;
      if (k === 'aarti' && x.i === 0) sc -= 6;
      if (k === 'camp' && s.stay === 'shivpuri') sc -= 2;
      if (x.ids.some((j) => ACTIVITIES[j].heavy) && (a.heavy || a.medium)) sc += 10;
      if (x.ids.some((j) => ACTIVITIES[j].heavy || ACTIVITIES[j].medium) && a.win) sc += 6;
      return [sc, x];
    }).sort((p, q) => p[0] - q[0] || p[1].i - q[1].i);
    let ok = false;
    for (const [, x] of cands) { const tl = scheduleDay(x, [...x.ids, k], s); if (tl) { x.ids.push(k); x.timeline = tl; ok = true; break; } }
    if (!ok) unplaced.push(k);
  }
  return { days, unplaced, arrival, origin };
}

const fits = (a, m) => (!a.age || (m.a >= a.age[0] && m.a <= a.age[1])) && (!a.wt || (m.w >= a.wt[0] && m.w <= a.wt[1]));

// Who takes part, what it costs, and any notes about members who can't
export function lineFor(k, s) {
  const a = activity(k, s), members = s.members;
  const yes = members.filter((m) => fits(a, m)).length;
  const no = members.map((m, i) => ({ m, i })).filter((x) => !fits(a, x.m));
  let amount = allIn(a, s.wantVid) * yes, extra = '', alt = 0;
  if (k === 'bungee' && no.length) {
    const sw = { ...ACTIVITIES.swing, ...(OPTIONS.swing.find((o) => (o.s || ACTIVITIES.swing.s) === a.s) || OPTIONS.swing[0]) };
    alt = no.filter((x) => fits(sw, x.m)).length; amount += allIn(sw, s.wantVid) * alt;
    extra = `${alt} on giant swing instead (${no.map((x) => '#' + (x.i + 1)).join(', ')})`;
  } else if (no.length) extra = `${no.map((x) => '#' + (x.i + 1)).join(', ')} sit out (age/weight limit)`;
  return { a, yes, alt, amount, extra, own: a.op === 'own' ? amount : 0, partner: a.op === 'partner' ? amount : 0 };
}

export function summarize(plan, s) {
  let total = 0, own = 0, partner = 0, driving = 0; const warnings = [];
  for (const x of plan.days) for (const ev of x.timeline) {
    if (ev.type === 'drive') driving += ev.mins;
    if (ev.type !== 'act') continue;
    const L = lineFor(ev.k, s); total += L.amount; own += L.own; partner += L.partner;
    if (L.extra) warnings.push(`Day ${x.i + 1}, ${shortName(ev.k)}: ${L.extra}`);
  }
  if (plan.unplaced.length) warnings.unshift(`Couldn't fit: ${plan.unplaced.map(shortName).join(', ')}. Add a day, change arrival or departure time, or remove something.`);
  if (plan.arrival > 21 * 60) warnings.unshift('Group arrives late on Day 1, so nothing is planned that day.');
  s.closed.forEach((i) => warnings.push(`Day ${i + 1} marked river closed: river activities moved to other days.`));
  const n = s.members.length;
  return { total, perPerson: total / n, own, commission: partner * 0.1, drivingHours: Math.round((driving / 60) * 10) / 10, warnings };
}

export const placeName = (p) => PLACES[p] || STAYS[p] || p;
export const bookedKeys = (plan) => [...new Set(plan.days.flatMap((x) => x.timeline.filter((e) => e.type === 'act').map((e) => e.k)))];

// What the customer changed compared with the plan the operator sent
export function diffPlans(orig, cur, plan) {
  const out = [], inPlan = bookedKeys(plan);
  for (const k of inPlan) if (OPTIONS[k] && choiceIndex(k, orig) !== choiceIndex(k, cur)) out.push(`${shortName(k)}: ${OPTIONS[k][choiceIndex(k, orig)].pn} → ${OPTIONS[k][choiceIndex(k, cur)].pn}`);
  for (const k of cur.removed) if (!orig.removed.includes(k)) out.push(`Skipped ${shortName(k)}`);
  for (const k of orig.removed) if (!cur.removed.includes(k)) out.push(`Added back ${shortName(k)}`);
  if (cur.wantVid !== orig.wantVid) out.push(cur.wantVid ? 'Added photos/video' : 'Removed photos/video');
  return out;
}
