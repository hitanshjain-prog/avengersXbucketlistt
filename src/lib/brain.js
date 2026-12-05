// Ask Bucky's AI brain (api/ask.js on Vercel) anything the booking flow can't answer.
// It gets the operator's real data as context, so it can't make up prices or seats.
import { getAuthToken } from './db.js';
import { DESTINATIONS, actsFor } from '../data/places.js';
import { ACTIVITIES, OPTIONS } from '../data/catalog.js';
import { FACTS } from './knowledge.js';

const HOST = 'https://deploymentavengers.vercel.app';
const endpoint = () => (typeof location !== 'undefined' && /deploymentavengers.*vercel\.app$|localhost/.test(location.host) ? '' : HOST) + '/api/ask';

function activitiesOf(place) {
  if (place !== 'rishikesh') return actsFor(place).map((a) => ({ name: a.name, price_per_person: a.p, video_extra: a.vid || null, minutes: a.d, start_times: a.sl, age: a.age, weight_kg: a.wt || null, meeting_point: a.meet }));
  return Object.entries(ACTIVITIES).filter(([, a]) => !a.place).map(([k, a]) => {
    const o = (OPTIONS[k] || []).find((x) => x.op === 'own') || (OPTIONS[k] || [])[0] || a;
    return { name: a.name, price_per_person: o.p ?? a.p ?? 0, video_extra: o.vid ?? null, minutes: a.d, start_times: a.sl || a.win, age: a.age || null, weight_kg: a.wt || null, includes: o.inc || null };
  });
}

export async function askBrain({ text, place, call, brief, history, kb }) {
  const d = DESTINATIONS[place], token = getAuthToken();
  if (!token) return null;
  const context = {
    destination: `${d.name}, ${d.state}`, operator: d.operator.name, operator_base: d.operator.base, hours: d.operator.hours, best_season: d.best,
    activities: activitiesOf(place),
    facilities_and_policies: FACTS.map(([, a]) => a.replace('{op}', d.operator.name).replace('{near}', 'cafés near the meeting point')),
    verified_answers: (kb || []).slice(0, 30),
    customer: call ? { language: call.lang, group_size: call.state?.size || null, date: call.state?.start || null, staying: call.state?.stay || call.state?.stayName || null } : null,
    current_plan: call?.quote?.items?.map((i) => ({ activity: ACTIVITIES[i.activity]?.name, day: i.day, time: i.time, seats: i.seats })) || null,
    booking: call?.booking ? { id: call.booking.id, status: 'seats held' } : null,
    live_briefing: brief ? brief.rows.map((r) => ({ activity: ACTIVITIES[r.activity]?.name, day: r.day, time: r.time, weather: r.weather?.ok ? `${r.weather.label}, ${r.weather.temp}°C, rain ${r.weather.rain}%` : 'not available yet', drive: r.drive ? `${r.drive.km} km, ${r.drive.mins} min from ${brief.hotel?.name}` : null })) : null,
    today: new Date().toDateString(),
  };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(endpoint(), { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question: text, history: (history || []).filter((m) => ['customer', 'ai', 'human'].includes(m.who)).slice(-8), context }) });
    clearTimeout(t);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
