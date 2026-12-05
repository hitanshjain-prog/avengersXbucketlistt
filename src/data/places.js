// Five destinations, each with its own made-up operator. The destinations are ones bucketlistt
// lists; the operators, prices, timings and seats are illustrative sample data.
// Rishikesh uses the full trip planner (catalog.js); the others use these activity lists.

export const DESTINATIONS = {
  rishikesh: {
    id: 'rishikesh', name: 'Rishikesh', state: 'Uttarakhand', lat: 30.0869, lon: 78.2676, emoji: '🌊', color: '#0f766e',
    tagline: 'Rafting, bungee and riverside camps on the Ganga', best: 'Sep – Jun',
    operator: { name: 'Ganga Adventures', base: 'Tapovan, Rishikesh', hours: '7 am – 9 pm' },
    labelSide: 'right', h: 20,
    show: [['🚣', 'River rafting · 9 / 16 / 24 km', 600, '2½–5½ h'], ['🪂', 'Bungee jump · 83 m', 3500, '4 h incl. transfer'], ['🎢', 'Giant swing', 3000, '3½ h'], ['🛶', 'Kayaking intro', 1500, '3 h'], ['🏕️', 'Riverside camp & bonfire', 800, 'Evening'], ['🧘', 'Yoga by the Ganga', 400, '75 min']],
  },
  mussoorie: {
    id: 'mussoorie', name: 'Mussoorie', state: 'Uttarakhand', lat: 30.4598, lon: 78.0644, emoji: '⛰️', color: '#7c3aed',
    tagline: 'Fly over the Doon valley, then zipline the ridge', best: 'Oct – Jun',
    operator: { name: 'Cloud End Flyers', base: 'Library Chowk, Mussoorie', hours: '8 am – 7 pm' },
    labelSide: 'left', h: 22,
  },
  manali: {
    id: 'manali', name: 'Manali', state: 'Himachal Pradesh', lat: 32.2432, lon: 77.1892, emoji: '🏔️', color: '#2563eb',
    tagline: 'Solang valley flights, Beas rapids and ATV trails', best: 'Mar – Jun, Sep – Dec',
    operator: { name: 'Solang Thrill Co.', base: 'Solang Valley Road, Manali', hours: '8 am – 6 pm' },
    labelSide: 'left', h: 62,
  },
  jaipur: {
    id: 'jaipur', name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873, emoji: '🎈', color: '#db2777',
    tagline: 'Sunrise balloons, leopard safaris and old-city rides', best: 'Oct – Mar',
    operator: { name: 'Pink City Trails', base: 'MI Road, Jaipur', hours: '5:30 am – 8 pm' },
    labelSide: 'left', h: 12,
  },
  goa: {
    id: 'goa', name: 'Goa', state: 'Goa', lat: 15.4909, lon: 73.8278, emoji: '🏝️', color: '#ea580c',
    tagline: 'Parasail, jet ski, scuba and a sunset cruise', best: 'Nov – Mar',
    operator: { name: 'Baga Splash Co.', base: 'Baga Beach, North Goa', hours: '9 am – 7 pm' },
    labelSide: 'right', h: 22,
  },
};

// Activities for the four non-Rishikesh destinations.
// p = price per person, d = minutes, sl = start times, cap = seats per slot, kw = how people ask for it
export const PLACE_ACTS = {
  mus_para: { place: 'mussoorie', cat: 'paragliding', emoji: '🪂', name: 'Tandem paragliding · Dhanaulti ridge', p: 3000, vid: 500, d: 120, sl: ['09:00', '10:30', '12:00', '13:30'], cap: 6, age: [10, 60], wt: [30, 100], meet: 'Cloud End Flyers desk, Library Chowk', kw: /para ?glid|paraglide|fly(ing)?\b|udna/i },
  mus_zip: { place: 'mussoorie', cat: 'zipline', emoji: '🧗', name: 'Valley zipline · 400 m', p: 1200, vid: 300, d: 60, sl: ['10:00', '11:30', '13:00', '14:30', '16:00'], cap: 12, age: [8, 65], wt: [25, 110], meet: 'Zipline point, Kempty Road', kw: /zip ?line|flying fox/i },
  mus_bungee: { place: 'mussoorie', cat: 'bungee', emoji: '🤸', name: 'Bungee jump · 70 m', p: 3500, vid: 800, d: 150, sl: ['10:00', '12:00', '14:00'], cap: 10, age: [12, 45], wt: [40, 110], meet: 'Cloud End Flyers desk, Library Chowk', kw: /bung/i },
  mus_camp: { place: 'mussoorie', cat: 'camp', emoji: '🏕️', name: 'Kanatal camp night & bonfire', p: 2200, d: 720, sl: ['17:00'], cap: 30, meet: 'Kanatal campsite (pickup from Library Chowk 4 pm)', kw: /camp|bonfire|tent|stay over/i },

  man_para: { place: 'manali', cat: 'paragliding', emoji: '🪂', name: 'Paragliding · Solang valley', p: 3000, vid: 500, d: 90, sl: ['09:30', '11:00', '12:30', '14:00'], cap: 8, age: [10, 60], wt: [30, 100], meet: 'Solang Thrill Co. hut, Solang Nala', kw: /para ?glid|paraglide|fly(ing)?\b|udna/i },
  man_raft: { place: 'manali', cat: 'rafting', emoji: '🚣', name: 'River rafting · Beas, 14 km', p: 1500, vid: 400, d: 150, sl: ['10:00', '12:00', '14:00'], cap: 16, age: [14, 60], meet: 'Babeli rafting point, Kullu', kw: /raft/i },
  man_bungee: { place: 'manali', cat: 'bungee', emoji: '🤸', name: 'Bungee jump · Solang', p: 3999, vid: 800, d: 120, sl: ['10:00', '12:00', '14:00'], cap: 10, age: [12, 45], wt: [40, 110], meet: 'Solang Thrill Co. hut, Solang Nala', kw: /bung/i },
  man_atv: { place: 'manali', cat: 'atv', emoji: '🏍️', name: 'ATV ride · Solang trail', p: 1500, d: 45, sl: ['10:00', '11:00', '12:00', '14:00', '15:00'], cap: 8, age: [16, 60], meet: 'Solang Thrill Co. hut, Solang Nala', kw: /\batv\b|quad|bike ride|off ?road/i },

  jai_balloon: { place: 'jaipur', cat: 'balloon', emoji: '🎈', name: 'Hot air balloon · sunrise over Amer', p: 12000, d: 180, sl: ['06:15'], cap: 8, age: [8, 70], meet: 'Pink City Trails van, MI Road (pickup 5:30 am)', kw: /balloon|hot air/i },
  jai_safari: { place: 'jaipur', cat: 'safari', emoji: '🐆', name: 'Jhalana leopard safari · open jeep', p: 3500, d: 150, sl: ['06:00', '15:30'], cap: 12, age: [5, 80], meet: 'Jhalana safari gate', kw: /safari|leopard|jeep|wildlife/i },
  jai_atv: { place: 'jaipur', cat: 'atv', emoji: '🏍️', name: 'ATV dune ride · Kukas', p: 2000, d: 60, sl: ['10:00', '12:00', '16:00'], cap: 8, age: [16, 60], meet: 'ATV track, Kukas (near Amer)', kw: /\batv\b|quad|dune|off ?road/i },
  jai_cycle: { place: 'jaipur', cat: 'cycle', emoji: '🚲', name: 'Old-city heritage cycle tour', p: 1800, d: 180, sl: ['06:30'], cap: 12, age: [12, 65], meet: 'Hawa Mahal front steps', kw: /cycl|bicycle|heritage|old city|walk/i },

  goa_para: { place: 'goa', cat: 'parasailing', emoji: '🪂', name: 'Parasailing · Baga', p: 1500, vid: 300, d: 45, sl: ['10:00', '11:30', '13:00', '14:30', '16:00'], cap: 12, age: [8, 65], wt: [25, 100], meet: 'Baga Splash Co. shack, Baga Beach', kw: /para ?sail|parachute/i },
  goa_jetski: { place: 'goa', cat: 'jetski', emoji: '🚤', name: 'Jet ski · 10 min ride', p: 1000, d: 30, sl: ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'], cap: 10, age: [12, 65], meet: 'Baga Splash Co. shack, Baga Beach', kw: /jet ?ski|water ?scooter|speed ?boat/i },
  goa_scuba: { place: 'goa', cat: 'scuba', emoji: '🤿', name: 'Try scuba · Grande Island', p: 3500, vid: 600, d: 300, sl: ['08:00'], cap: 12, age: [10, 55], meet: 'Sinquerim jetty, Candolim', kw: /scuba|diving|dive|snorkel/i },
  goa_bungee: { place: 'goa', cat: 'bungee', emoji: '🤸', name: 'Bungee jump over the lake · Mayem', p: 3999, vid: 800, d: 120, sl: ['10:00', '12:00', '14:00', '16:00'], cap: 10, age: [12, 45], wt: [40, 110], meet: 'Mayem Lake bungee tower', kw: /bung/i },
  goa_cruise: { place: 'goa', cat: 'cruise', emoji: '🛥️', name: 'Sunset cruise · Mandovi river', p: 1200, d: 90, sl: ['17:30'], cap: 40, age: [0, 99], meet: 'Santa Monica jetty, Panaji', kw: /cruise|sunset|boat ride|party boat/i },
};

export const actsFor = (place) => Object.entries(PLACE_ACTS).filter(([, a]) => a.place === place).map(([k, a]) => ({ key: k, ...a }));
// Which destination offers something the customer asked for (for "that's in Goa!" replies)
export const whereOffered = (text) => {
  const out = {};
  for (const [k, a] of Object.entries(PLACE_ACTS)) if (a.kw.test(text)) (out[a.place] ||= []).push(k);
  return out;
};

// Where each meeting point is (approximate), for live travel time and weather
export const MEET_COORDS = [
  [/tapovan/i, [30.1278, 78.3189]], [/shivpuri/i, [30.1361, 78.3878]], [/brahmpuri/i, [30.1300, 78.3600]], [/kunja/i, [30.1983, 78.3270]],
  [/ram jhula|parmarth/i, [30.1236, 78.3150]], [/laxman/i, [30.1270, 78.3290]], [/neer/i, [30.1432, 78.3363]], [/beatles/i, [30.1167, 78.3150]], [/mohan/i, [30.1405, 78.4045]],
  [/library chowk/i, [30.4565, 78.0645]], [/kempty/i, [30.4900, 78.0380]], [/kanatal/i, [30.4117, 78.3486]],
  [/solang/i, [32.3166, 77.1576]], [/babeli|kullu/i, [31.9800, 77.1200]],
  [/mi road/i, [26.9157, 75.8070]], [/jhalana/i, [26.8746, 75.8290]], [/kukas/i, [26.9900, 75.8600]], [/hawa mahal/i, [26.9239, 75.8267]],
  [/baga/i, [15.5553, 73.7517]], [/sinquerim|candolim/i, [15.5010, 73.7680]], [/mayem/i, [15.5765, 73.9380]], [/santa monica|panaji/i, [15.5000, 73.8300]],
];
export const meetCoords = (label, place) => (MEET_COORDS.find(([re]) => re.test(label || ''))?.[1]) || (DESTINATIONS[place] ? [DESTINATIONS[place].lat, DESTINATIONS[place].lon] : null);
export const placeOfActivity = (k) => PLACE_ACTS[k]?.place || 'rishikesh';
