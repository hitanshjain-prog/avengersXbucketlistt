// Live information from free, keyless public services (called from the browser):
//  - weather: Open-Meteo hourly forecast (up to 16 days ahead)
//  - places:  OpenStreetMap Nominatim search, kept near the destination
//  - routes:  OSRM driving route (distance and time)
// Every call has a timeout and a clear "couldn't check" fallback; nothing is invented.
import { DESTINATIONS, meetCoords, placeOfActivity } from '../data/places.js';

const cache = new Map();
async function getJSON(url, ms = 7000) {
  if (cache.has(url)) return cache.get(url);
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); cache.set(url, j); return j;
  } finally { clearTimeout(t); }
}

const WMO = { 0: ['Clear', '☀️'], 1: ['Mostly clear', '🌤️'], 2: ['Partly cloudy', '⛅'], 3: ['Cloudy', '☁️'], 45: ['Fog', '🌫️'], 48: ['Fog', '🌫️'], 51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'], 55: ['Drizzle', '🌧️'], 61: ['Light rain', '🌦️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'], 71: ['Light snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'], 80: ['Showers', '🌦️'], 81: ['Showers', '🌧️'], 82: ['Heavy showers', '⛈️'], 95: ['Thunderstorm', '⛈️'], 96: ['Thunderstorm', '⛈️'], 99: ['Thunderstorm', '⛈️'] };

// Forecast for one place, day and time ("HH:MM"). Returns {ok, temp, rain, code, label, icon, risk} or {ok:false, reason}
export async function slotWeather(lat, lon, day, time) {
  const daysAhead = Math.round((new Date(day + 'T00:00') - new Date(new Date().toDateString())) / 86400000);
  if (daysAhead > 15) return { ok: false, reason: 'far', daysAhead };
  try {
    const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&timezone=Asia%2FKolkata&forecast_days=16`);
    const i = j.hourly.time.indexOf(`${day}T${time.slice(0, 2)}:00`);
    if (i < 0) return { ok: false, reason: 'missing' };
    const code = j.hourly.weather_code[i], rain = j.hourly.precipitation_probability[i] ?? 0, wind = j.hourly.wind_speed_10m[i] ?? 0;
    const [label, icon] = WMO[code] || ['—', '🌡️'];
    const risk = code >= 95 || rain >= 70 || wind >= 40 ? 'high' : rain >= 40 || code >= 61 || wind >= 28 ? 'some' : 'low';
    return { ok: true, temp: Math.round(j.hourly.temperature_2m[i]), rain, wind: Math.round(wind), code, label, icon, risk };
  } catch { return { ok: false, reason: 'offline' }; }
}

// Find a hotel / area near the destination
export async function findPlace(q, place) {
  const d = DESTINATIONS[place]; if (!q || !d) return null;
  const box = [d.lon - 0.35, d.lat + 0.35, d.lon + 0.35, d.lat - 0.35].join(',');
  try {
    const r = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&bounded=1&viewbox=${box}&q=${encodeURIComponent(q)}`);
    if (!r?.length) return null;
    return { lat: +r[0].lat, lon: +r[0].lon, name: r[0].display_name.split(',').slice(0, 2).join(',') };
  } catch { return null; }
}

// Driving distance and time
export async function driveTime(a, b) {
  try {
    const j = await getJSON(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=false`);
    const r = j.routes?.[0]; if (!r) return null;
    return { km: Math.round(r.distance / 100) / 10, mins: Math.max(3, Math.round((r.duration / 60) * 1.35)) }; // hill / town roads are slower than the router assumes
  } catch { return null; }
}

const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${(h + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Everything for the quote's "adventure briefing": weather per slot + travel from the hotel
export async function briefing(items, stay) {
  if (!items?.length) return null;
  const place = placeOfActivity(items[0].activity);
  const hotel = stay && !/not decided|your hotel|somewhere else/i.test(stay) ? await findPlace(stay, place) : null;
  const rows = await Promise.all(items.map(async (it) => {
    const pt = meetCoords(it.meet, place);
    const [w, dr] = await Promise.all([pt ? slotWeather(pt[0], pt[1], it.day, it.time) : null, hotel && pt ? driveTime([hotel.lat, hotel.lon], pt) : null]);
    const leave = dr ? fmt(toMin(it.time) - dr.mins - 20) : null; // 20 min to check in
    return { ...it, weather: w, drive: dr, leave };
  }));
  return { place, hotel, rows, checkedAt: new Date().toISOString() };
}
