// "How do I get there?" — door-to-door travel planner.
// Finds the traveller's start point (typed address or live GPS), measures the real road route
// (OpenStreetMap + OSRM), then compares 4 ways to come: flight, train, bus and car.
// Fares are planning estimates from public fare levels (Dec 2026), never quotes; each option links
// to a live search so people can check today's price and seats.
import { DESTINATIONS } from '../data/places.js';

async function getJSON(url, ms = 8000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

// Where people arrive in each destination, and the last stretch to the activity base
export const HUBS = {
  rishikesh: {
    air: { name: 'Dehradun Jolly Grant airport', code: 'DED', at: [30.1897, 78.1803], km: 20, mins: 40, cab: 1000 },
    rail: { name: 'Haridwar Junction', at: [29.9476, 78.1606], km: 25, mins: 50, cab: 900, shared: 'shared auto / bus ₹60–100' },
    bus: { name: 'Rishikesh ISBT', at: [30.1035, 78.2930], km: 4, mins: 15, cab: 200, shared: 'shared auto ₹30' },
  },
  mussoorie: {
    air: { name: 'Dehradun Jolly Grant airport', code: 'DED', at: [30.1897, 78.1803], km: 60, mins: 105, cab: 2200 },
    rail: { name: 'Dehradun station', at: [30.3155, 78.0322], km: 35, mins: 75, cab: 1400, shared: 'Uttarakhand Roadways bus ₹100' },
    bus: { name: 'Dehradun ISBT', at: [30.2879, 77.9968], km: 38, mins: 80, cab: 1500, shared: 'local bus up to Mussoorie ₹100' },
  },
  manali: {
    air: { name: 'Kullu–Bhuntar airport', code: 'KUU', at: [31.8763, 77.1544], km: 50, mins: 90, cab: 2500, note: 'few flights, mostly from Delhi; mountain weather can cancel them' },
    rail: { name: 'Chandigarh station', at: [30.7020, 76.8206], km: 310, mins: 540, cab: 7000, shared: 'overnight Volvo to Manali ₹1,100–1,500', note: 'no broad-gauge line to Manali; the train goes to Chandigarh, then a Volvo bus' },
    bus: { name: 'Manali bus stand', at: [32.2397, 77.1887], km: 3, mins: 10, cab: 300, shared: 'walk / auto' },
  },
  jaipur: {
    air: { name: 'Jaipur airport', code: 'JAI', at: [26.8242, 75.8122], km: 12, mins: 30, cab: 450 },
    rail: { name: 'Jaipur Junction', at: [26.9196, 75.7878], km: 3, mins: 15, cab: 200, shared: 'auto ₹80' },
    bus: { name: 'Sindhi Camp bus stand', at: [26.9227, 75.8000], km: 3, mins: 15, cab: 200, shared: 'auto ₹80' },
  },
  jimcorbett: {
    air: { name: 'Pantnagar airport', code: 'PGH', at: [29.0334, 79.4737], km: 85, mins: 150, cab: 2800, note: 'few flights; many people fly to Delhi and take the train' },
    rail: { name: 'Ramnagar station', at: [29.3946, 79.1250], km: 20, mins: 35, cab: 800, shared: 'shared jeep ₹80' },
    bus: { name: 'Ramnagar bus stand', at: [29.3920, 79.1270], km: 20, mins: 35, cab: 800, shared: 'shared jeep ₹80' },
  },
  tehri: {
    air: { name: 'Dehradun Jolly Grant airport', code: 'DED', at: [30.1897, 78.1803], km: 80, mins: 150, cab: 3000 },
    rail: { name: 'Rishikesh (Yog Nagari) station', at: [30.0870, 78.2690], km: 78, mins: 140, cab: 2800, shared: 'shared jeep to New Tehri ₹250' },
    bus: { name: 'New Tehri bus stand', at: [30.3780, 78.4320], km: 10, mins: 25, cab: 500, shared: 'local jeep ₹50' },
  },
  mountabu: {
    air: { name: 'Udaipur airport', code: 'UDR', at: [24.6177, 73.8961], km: 170, mins: 210, cab: 3500 },
    rail: { name: 'Abu Road station', at: [24.4800, 72.7840], km: 28, mins: 50, cab: 900, shared: 'bus up the hill ₹60' },
    bus: { name: 'Mount Abu bus stand', at: [24.5930, 72.7090], km: 3, mins: 10, cab: 200, shared: 'walk / auto' },
  },
  ranthambore: {
    air: { name: 'Jaipur airport', code: 'JAI', at: [26.8242, 75.8122], km: 160, mins: 210, cab: 3500 },
    rail: { name: 'Sawai Madhopur station', at: [26.0049, 76.3590], km: 12, mins: 25, cab: 400, shared: 'auto ₹100' },
    bus: { name: 'Sawai Madhopur bus stand', at: [26.0230, 76.3500], km: 12, mins: 25, cab: 400, shared: 'auto ₹100' },
  },
  jawai: {
    air: { name: 'Udaipur airport', code: 'UDR', at: [24.6177, 73.8961], km: 150, mins: 180, cab: 3200 },
    rail: { name: 'Jawai Bandh station', at: [25.1000, 73.1300], km: 12, mins: 25, cab: 600, shared: 'camp pickup' },
    bus: { name: 'Sumerpur bus stand', at: [25.1530, 73.0820], km: 15, mins: 30, cab: 700, shared: 'camp pickup' },
  },
  goa: {
    air: { name: 'Goa Mopa airport (north Goa)', code: 'GOX', at: [15.7440, 73.8607], km: 35, mins: 55, cab: 1500 },
    rail: { name: 'Thivim station', at: [15.6116, 73.8723], km: 20, mins: 35, cab: 800, shared: 'bus to Mapusa then Baga ₹50' },
    bus: { name: 'Mapusa bus stand', at: [15.5918, 73.8095], km: 10, mins: 25, cab: 400, shared: 'local bus ₹25' },
  },
};

// Big airports, to find the one nearest the traveller
const AIRPORTS = [
  ['DEL', 'Delhi', 28.5562, 77.1], ['BOM', 'Mumbai', 19.0896, 72.8656], ['BLR', 'Bengaluru', 13.1986, 77.7066], ['MAA', 'Chennai', 12.9941, 80.1709],
  ['CCU', 'Kolkata', 22.6547, 88.4467], ['HYD', 'Hyderabad', 17.2403, 78.4294], ['PNQ', 'Pune', 18.5821, 73.9197], ['AMD', 'Ahmedabad', 23.0772, 72.6347],
  ['JAI', 'Jaipur', 26.8242, 75.8122], ['LKO', 'Lucknow', 26.7606, 80.8893], ['IXC', 'Chandigarh', 30.6735, 76.7885], ['GOX', 'Goa', 15.744, 73.8607],
  ['COK', 'Kochi', 10.152, 76.4019], ['IDR', 'Indore', 22.7218, 75.8011], ['NAG', 'Nagpur', 21.0922, 79.0472], ['PAT', 'Patna', 25.5913, 85.088],
  ['BBI', 'Bhubaneswar', 20.2444, 85.8178], ['GAU', 'Guwahati', 26.1061, 91.5859], ['VNS', 'Varanasi', 25.4524, 82.8593], ['BHO', 'Bhopal', 23.2875, 77.3374],
  ['DED', 'Dehradun', 30.1897, 78.1803], ['UDR', 'Udaipur', 24.6177, 73.8961], ['PGH', 'Pantnagar', 29.0334, 79.4737], ['ATQ', 'Amritsar', 31.7096, 74.7973], ['TRV', 'Thiruvananthapuram', 8.4821, 76.92], ['IXB', 'Bagdogra', 26.6812, 88.3286],
];

const R = 6371, rad = (x) => (x * Math.PI) / 180;
export const crowKm = (a, b) => { const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const r10 = (n) => Math.round(n / 10) * 10, r50 = (n) => Math.round(n / 50) * 50;

// Traveller's start: any address/city in India
export async function geocodeIndia(q) {
  try {
    const r = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`);
    if (!r?.length) return null;
    return { at: [+r[0].lat, +r[0].lon], name: r[0].display_name.split(',').slice(0, 3).join(',').trim() };
  } catch { return null; }
}
export async function reverseIndia(at) {
  try { const r = await getJSON(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${at[0]}&lon=${at[1]}`); return r?.display_name?.split(',').slice(0, 3).join(',').trim() || 'your location'; }
  catch { return 'your location'; }
}
async function road(a, b) {
  try {
    const j = await getJSON(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=false`, 10000);
    const x = j.routes?.[0]; if (!x) return null;
    return { km: Math.round(x.distance / 1000), mins: Math.round((x.duration / 60) * 1.15) };
  } catch { return null; }
}

export const gmaps = (from, to, mode = 'driving') => `https://www.google.com/maps/dir/?api=1&origin=${from[0]},${from[1]}&destination=${to[0]},${to[1]}&travelmode=${mode}`;
const hrs = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`);
export { hrs };

// Build the 4 options and pick the best for this group
export async function travelOptions({ from, place, size = 2, day }) {
  const D = DESTINATIONS[place], H = HUBS[place], base = [D.lat, D.lon];
  const crow = crowKm(from.at, base);
  const rd = (await road(from.at, base)) || { km: Math.round(crow * 1.3), mins: Math.round(crow * 1.3 * 1.25), est: true };
  const nearAir = AIRPORTS.map(([code, city, la, lo]) => ({ code, city, at: [la, lo], km: crowKm(from.at, [la, lo]) })).sort((a, b) => a.km - b.km)[0];
  const opts = [];
  const D8 = (day || '').replace(/-/g, '');

  // ✈️ Flight
  if (rd.km > 350 && nearAir.code !== H.air.code) {
    const toAir = { km: Math.round(nearAir.km * 1.3), mins: Math.round(25 + nearAir.km * 1.3 * 1.6) };
    const fly = Math.round(60 + (crowKm(nearAir.at, H.air.at) / 700) * 60);
    const fare = Math.min(14000, Math.max(3500, r50(2600 + crowKm(nearAir.at, H.air.at) * 3.2)));
    const cabShare = Math.ceil(size / 4) * H.air.cab / size;
    const legs = [
      { icon: '🚕', title: `Home → ${nearAir.city} airport (${nearAir.code})`, mins: toAir.mins, cost: r10(Math.max(300, toAir.km * 18) * Math.ceil(size / 4) / size), note: 'cab / metro; be there 2 h before departure' },
      { icon: '🛂', title: 'Check-in & security', mins: 120 },
      { icon: '✈️', title: `Flight ${nearAir.code} → ${H.air.code}${fly > 150 ? ' (may have 1 stop)' : ''}`, mins: fly, cost: fare, note: H.air.note || 'cheapest 3–4 weeks ahead; early-morning flights are cheaper', link: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${nearAir.code} to ${H.air.code}${day ? ' on ' + day : ''}`)}`, linkText: 'Check live flight prices' },
      { icon: '🚖', title: `${H.air.name} → activity base`, mins: H.air.mins + 20, cost: r10(cabShare), note: `prepaid taxi ~${'₹' + H.air.cab.toLocaleString('en-IN')} per car (up to 4)` },
    ];
    opts.push({ mode: 'flight', icon: '✈️', label: 'Flight', legs });
  }
  // 🚆 Train (3AC)
  {
    const railKm = Math.round(rd.km * (place === 'manali' ? 0.85 : 1.05));
    const trainMins = Math.round((railKm / 55) * 60);
    const ac3 = r10(Math.max(350, 180 + railKm * 1.35)), sl = r10(Math.max(150, 60 + railKm * 0.48));
    const H2 = H.rail;
    const legs = [
      { icon: '🚕', title: 'Home → your nearest main railway station', mins: 40, cost: r10(250 * Math.ceil(size / 4) / size), note: 'reach 30 min before departure' },
      { icon: '🚆', title: `Train to ${H2.name}`, mins: trainMins, cost: ac3, note: `3AC ≈ ₹${ac3.toLocaleString('en-IN')} · Sleeper ≈ ₹${sl.toLocaleString('en-IN')}. ${trainMins > 480 ? 'Overnight trains save a hotel night.' : ''}${H2.note ? ' ' + H2.note + '.' : ''}`, link: `https://www.google.com/search?q=${encodeURIComponent(`trains from ${from.name.split(',')[0]} to ${H2.name}`)}`, linkText: 'See live trains & seats' },
      { icon: '🚖', title: `${H2.name} → activity base`, mins: H2.mins + 15, cost: r10(Math.ceil(size / 4) * H2.cab / size), note: `taxi ~₹${H2.cab.toLocaleString('en-IN')} per car${H2.shared ? ' · or ' + H2.shared : ''}` },
    ];
    if (rd.km > 60) opts.push({ mode: 'train', icon: '🚆', label: 'Train', legs });
  }
  // 🚌 Bus (AC Volvo / sleeper)
  {
    const H3 = H.bus, busMins = Math.round((rd.km / 44) * 60), fare = r10(Math.max(250, rd.km * 2.3));
    const city = from.name.split(',')[0];
    const legs = [
      { icon: '🛺', title: 'Home → your city’s main bus stand / boarding point', mins: 35, cost: r10(200 * Math.ceil(size / 4) / size) },
      { icon: '🚌', title: `AC Volvo bus to ${H3.name}`, mins: busMins, cost: fare, note: rd.km > 1300 ? 'no single bus covers this; you’d change at Delhi/Chandigarh — tiring, only if you love road trips' : busMins > 480 ? 'overnight buses leave 5–10 pm and arrive early morning' : 'buses every 1–2 hours in season', link: `https://www.redbus.in/search?fromCityName=${encodeURIComponent(city)}&toCityName=${encodeURIComponent(D.name)}${D8 ? '&onward=' + day : ''}`, linkText: 'See live buses & seats' },
      { icon: '🚖', title: `${H3.name} → activity base`, mins: H3.mins + 10, cost: r10(Math.ceil(size / 4) * H3.cab / size), note: H3.shared ? 'or ' + H3.shared : '' },
    ];
    opts.push({ mode: 'bus', icon: '🚌', label: 'Bus', legs });
  }
  // 🚗 Car (self-drive or cab)
  {
    const cars = Math.ceil(size / 4), perCar = r50(rd.km * 7.5 + rd.km * 1.6); // fuel + tolls
    const stops = rd.km > 450 ? Math.floor(rd.km / 350) : 0, nights = Math.floor(rd.km / 750);
    const legs = [
      { icon: '🚗', title: `Drive from your doorstep (${rd.km.toLocaleString('en-IN')} km${rd.est ? ', estimated' : ''})`, mins: rd.mins + stops * 30 + nights * 600, cost: r10((perCar * cars) / size), note: `fuel + tolls ≈ ₹${perCar.toLocaleString('en-IN')} per car (${cars} car${cars > 1 ? 's' : ''} for ${size}). A one-way cab costs about 2–3× this.${nights ? ` Too far for one day — includes ${nights} night halt${nights > 1 ? 's' : ''} on the way.` : stops ? ` Plan ${stops} food/rest stop${stops > 1 ? 's' : ''}.` : ''}${['manali', 'mussoorie', 'tehri', 'jimcorbett', 'mountabu'].includes(place) ? ' Last stretch is hill roads — drive in daylight.' : ''}`, link: gmaps(from.at, base), linkText: 'Live route & traffic in Google Maps' },
    ];
    opts.push({ mode: 'car', icon: '🚗', label: 'Car', legs });
  }

  for (const o of opts) {
    o.mins = o.legs.reduce((s, l) => s + (l.mins || 0), 0);
    o.cost = o.legs.reduce((s, l) => s + (l.cost || 0), 0);
  }
  // Best = cheapest once time is valued (₹200 per hour for a 20–30-year-old's trip), with common-sense nudges
  const score = (o) => o.cost + (o.mins / 60) * 200 + (o.mode === 'car' && rd.km > 700 ? 4000 : 0) + (o.mode === 'bus' && o.mins > 16 * 60 ? 2500 : 0) + (o.mode === 'car' && size >= 3 && rd.km < 450 ? -800 : 0);
  const best = [...opts].sort((a, b) => score(a) - score(b))[0];
  const cheapest = [...opts].sort((a, b) => a.cost - b.cost)[0], fastest = [...opts].sort((a, b) => a.mins - b.mins)[0];
  for (const o of opts) { o.best = o === best; o.cheapest = o === cheapest; o.fastest = o === fastest; }
  const why = best.mode === 'car' ? `${size >= 3 ? `you’re ${size}, so splitting one car is cheap` : 'it’s a short drive'} and you go door to door`
    : best.mode === 'flight' ? `it’s ${rd.km.toLocaleString('en-IN')} km by road, so flying saves ${hrs(Math.max(0, (opts.find((o) => o.mode === 'train')?.mins || 0) - best.mins))} for a fair price`
    : best.mode === 'train' ? `it’s the best mix of price and comfort for ${rd.km.toLocaleString('en-IN')} km${best.mins > 480 ? ', and an overnight train saves a hotel night' : ''}`
    : `AC Volvo buses run straight there and it’s the cheapest comfortable way for ${rd.km.toLocaleString('en-IN')} km`;
  return { from, place, size, day, roadKm: rd.km, opts, best, why, hub: H, base };
}

// Clock times for a chosen option, working back from when they need to be at the activity.
// Journeys over 10 hours are planned to reach the evening before (no one should go straight
// from an overnight bus to a bungee jump).
export function timeline(opt, startHHMM = '10:00', day) {
  const [h0, m0] = startHHMM.split(':').map(Number);
  const longTrip = opt.mins > 10 * 60;
  // Same day if they can leave after 5 am; overnight bus/train → reach 9 am the day before; otherwise reach by 6 pm the day before
  let reach = h0 * 60 + m0 - 30;
  if (longTrip || reach - opt.mins < 5 * 60) reach = (opt.mode === 'bus' || opt.mode === 'train') && opt.mins >= 9 * 60 && opt.mins <= 15 * 60 ? 9 * 60 - 1440 : 18 * 60 - 1440;
  let t = reach - opt.mins;
  const base = day ? new Date(day + 'T00:00') : null;
  const label = (m) => {
    const d = Math.floor(m / 1440), mm = m - d * 1440, h = Math.floor(mm / 60), x = mm % 60;
    const time = `${(h + 11) % 12 + 1}:${String(x).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
    if (!base) return d ? `${time} (${d < 0 ? -d + ' day' + (d < -1 ? 's' : '') + ' before' : 'next day'})` : time;
    const dt = new Date(base); dt.setDate(dt.getDate() + d);
    return `${dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  };
  const steps = [];
  for (const l of opt.legs) { steps.push({ ...l, when: label(t) }); t += l.mins || 0; }
  return { steps, longTrip: reach < 0, leave: steps[0]?.when, reach: label(reach) };
}
