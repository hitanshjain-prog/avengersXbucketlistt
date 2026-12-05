// Sample data for the prototype. Operator names, prices and drive times are illustrative.
// Bungee pickup times and the 12–45 yrs / 40–110 kg limits follow Jumpin Heights' published details.

export const PLACES = {
  tapovan: 'Tapovan', lj: 'Laxman Jhula', rj: 'Parmarth Ghat, Ram Jhula', beatles: 'Beatles Ashram',
  neer: 'Neer Garh', shivpuri: 'Shivpuri', brahmpuri: 'Brahmpuri', mohan: 'Mohan Chatti', kunja: 'Kunjapuri',
};

// Approximate drive times in minutes
const DRIVE = {
  'tapovan|lj': 10, 'tapovan|rj': 20, 'tapovan|beatles': 20, 'tapovan|neer': 15, 'tapovan|shivpuri': 35,
  'tapovan|brahmpuri': 20, 'tapovan|mohan': 45, 'tapovan|kunja': 50, 'lj|rj': 15, 'lj|beatles': 15, 'lj|neer': 15,
  'lj|shivpuri': 40, 'lj|mohan': 50, 'lj|kunja': 55, 'rj|beatles': 10, 'rj|neer': 30, 'rj|shivpuri': 50,
  'rj|mohan': 60, 'rj|kunja': 60, 'beatles|neer': 30, 'beatles|shivpuri': 50, 'neer|shivpuri': 45,
  'shivpuri|brahmpuri': 20, 'shivpuri|mohan': 60, 'shivpuri|kunja': 70, 'kunja|neer': 55, 'kunja|beatles': 60,
};
export const drive = (a, b) => (a === b ? 0 : DRIVE[`${a}|${b}`] ?? DRIVE[`${b}|${a}`] ?? 45);

export const ORIGINS = {
  delhi: { label: 'Delhi, by road', short: 'Delhi', mins: 360 },
  dehradunAir: { label: 'Dehradun airport (flight landed)', short: 'Dehradun airport', mins: 45 },
  dehradun: { label: 'Dehradun, by road', short: 'Dehradun', mins: 75 },
  haridwar: { label: 'Haridwar station', short: 'Haridwar', mins: 45 },
  chandigarh: { label: 'Chandigarh, by road', short: 'Chandigarh', mins: 300 },
  local: { label: 'Already in Rishikesh', short: 'Rishikesh', mins: 0 },
};

export const STAYS = { tapovan: 'Tapovan', lj: 'Laxman Jhula', rj: 'Ram Jhula', shivpuri: 'Shivpuri riverside camp' };

// Base activities. s/e = start/end place, d = minutes, sl = fixed slots, win = opening window
export const ACTIVITIES = {
  raft16: { cat: 'rafting', name: 'River rafting · Shivpuri → NIM Beach, 16 km', s: 'tapovan', e: 'tapovan', d: 240, sl: ['08:30', '11:00'], heavy: 1, river: 1, age: [14, 60] },
  raft9: { cat: 'rafting', name: 'River rafting · Brahmpuri → NIM Beach, 9 km', s: 'tapovan', e: 'tapovan', d: 150, sl: ['09:00', '11:30', '14:00'], medium: 1, river: 1, age: [12, 60] },
  raft24: { cat: 'rafting', name: 'River rafting · Marine Drive → NIM Beach, 24 km', s: 'tapovan', e: 'tapovan', d: 330, sl: ['08:00'], heavy: 1, river: 1, age: [14, 60] },
  bungee: { cat: 'bungee', name: 'Bungee jump · 83 m, Mohan Chatti', s: 'tapovan', e: 'tapovan', d: 240, sl: ['09:00', '11:00', '13:00', '14:30'], heavy: 1, age: [12, 45], wt: [40, 110] },
  swing: { cat: 'swing', name: 'Giant swing · Mohan Chatti', s: 'tapovan', e: 'tapovan', d: 210, sl: ['09:00', '11:00', '13:00', '14:30'], medium: 1, age: [12, 55], wt: [35, 120] },
  kayak: { cat: 'kayak', name: 'Kayaking intro session · Shivpuri', s: 'shivpuri', e: 'shivpuri', d: 180, sl: ['10:00', '14:00'], medium: 1, river: 1, age: [14, 55] },
  kunja: { cat: 'sunrise', name: 'Kunjapuri temple sunrise', s: 'kunja', e: 'kunja', d: 120, sl: ['05:30'] },
  yoga: { cat: 'yoga', name: 'Morning yoga by the Ganga', s: 'tapovan', e: 'tapovan', d: 75, sl: ['07:00'] },
  neer: { cat: 'waterfall', name: 'Neer Garh waterfall hike', s: 'neer', e: 'neer', d: 150, win: ['08:00', '15:00'] },
  beatles: { cat: 'sights', name: 'Beatles Ashram', s: 'beatles', e: 'beatles', d: 90, win: ['10:00', '16:00'], op: 'free', p: 150, inc: 'Entry ticket at gate' },
  lj: { cat: 'sights', name: 'Laxman Jhula walk & cafés', s: 'lj', e: 'lj', d: 120, win: ['09:00', '19:00'], op: 'free', p: 0 },
  aarti: { cat: 'aarti', name: 'Ganga Aarti', s: 'rj', e: 'rj', d: 75, sl: ['17:45'], op: 'free', p: 0, inc: 'Arrive early for a spot on the steps' },
  camp: { cat: 'camp', name: 'Riverside camp dinner & bonfire', s: 'shivpuri', e: 'shivpuri', d: 150, sl: ['19:00'] },
};

// Operator options for the same activity. op: own | partner | free. vid: 0 included, number extra, null none
export const OPTIONS = {
  raft16: [
    { pn: 'Your company', op: 'own', p: 1000, vid: 500, inc: 'Jeep from Tapovan · cliff jump & body surfing' },
    { pn: 'Ganga Wave Rafting', op: 'partner', p: 900, vid: 600, sl: ['09:00', '12:00'], inc: 'Jeep from Tapovan' },
    { pn: 'Red Rock Rafters', op: 'partner', p: 1200, vid: 0, sl: ['08:00', '10:30'], inc: 'GoPro video included · snacks at beach' },
  ],
  raft9: [
    { pn: 'Your company', op: 'own', p: 600, vid: 400, inc: 'Jeep from Tapovan' },
    { pn: 'Ganga Wave Rafting', op: 'partner', p: 500, vid: 500, sl: ['10:00', '13:00'], inc: 'Jeep from Tapovan' },
    { pn: 'Shiv River Co.', op: 'partner', p: 700, vid: 0, inc: 'Video included' },
  ],
  raft24: [
    { pn: 'Ganga Wave Rafting', op: 'partner', p: 1500, vid: 600, inc: 'Jeep from Tapovan · lunch on beach' },
    { pn: 'Your company', op: 'own', p: 1700, vid: 500, sl: ['08:30'], inc: 'Jeep from Tapovan · lunch on beach' },
    { pn: 'Himalaya Paddlers', op: 'partner', p: 1400, vid: null, sl: ['07:30'], inc: 'Jeep from Tapovan' },
  ],
  bungee: [
    { pn: 'Summit Bungy', name: 'Bungee jump · 83 m, Mohan Chatti', op: 'partner', p: 3500, vid: 900, inc: 'Pickup from Tapovan · certificate' },
    { pn: 'Valley Jump Park', name: 'Bungee jump · Shivpuri', op: 'partner', p: 2800, vid: 700, s: 'shivpuri', e: 'shivpuri', d: 150, sl: ['10:00', '12:00', '15:00'], inc: 'Reach Shivpuri yourself' },
    { pn: 'Cliffside Bungee', name: 'Bungee jump · Mohan Chatti', op: 'partner', p: 3999, vid: 0, sl: ['09:30', '12:30'], inc: 'Pickup from Tapovan · video included' },
  ],
  swing: [
    { pn: 'Summit Bungy', name: 'Giant swing · Mohan Chatti', op: 'partner', p: 3000, vid: 900, inc: 'Pickup from Tapovan' },
    { pn: 'Valley Jump Park', name: 'Giant swing · Shivpuri', op: 'partner', p: 2400, vid: 700, s: 'shivpuri', e: 'shivpuri', d: 120, sl: ['10:00', '12:00', '15:00'], inc: 'Reach Shivpuri yourself' },
  ],
  kayak: [
    { pn: 'Your company', op: 'own', p: 1500, vid: 400, inc: 'Instructor 1:3, all gear' },
    { pn: 'Paddle Point', op: 'partner', p: 1300, vid: null, sl: ['09:00', '13:00'], inc: 'Instructor 1:5, all gear' },
  ],
  kunja: [
    { pn: 'Local taxi partner', op: 'partner', p: 400, vid: null, inc: 'Shared taxi, self-guided' },
    { pn: 'Sunrise Treks', op: 'partner', p: 600, vid: null, inc: 'Guide + chai at the top' },
  ],
  yoga: [
    { pn: 'Riverside yoga shala', op: 'partner', p: 400, vid: null, inc: 'Mat provided' },
    { pn: 'Ashram drop-in class', op: 'partner', p: 200, vid: null, s: 'rj', e: 'rj', sl: ['06:30'], inc: 'Bring your own mat' },
  ],
  neer: [
    { pn: 'Your company', op: 'own', p: 300, vid: null, inc: 'Guide included' },
    { pn: 'Self-guided', op: 'free', p: 0, vid: null, inc: 'No guide, pay entry at gate' },
  ],
  camp: [
    { pn: 'Your company', op: 'own', p: 800, vid: null, inc: 'Dinner, bonfire, music' },
    { pn: 'Riverbank Camps', op: 'partner', p: 650, vid: null, inc: 'Dinner, bonfire' },
  ],
};

export const INTERESTS = [
  ['rafting', 'Rafting'], ['bungee', 'Bungee'], ['swing', 'Giant swing'], ['kayak', 'Kayaking'], ['sunrise', 'Sunrise trip'],
  ['waterfall', 'Waterfall hike'], ['yoga', 'Yoga'], ['aarti', 'Ganga Aarti'], ['camp', 'Camp night'], ['sights', 'Sights & cafés'],
];
export const KEYWORDS = {
  rafting: /raft/i, bungee: /bung/i, swing: /swing/i, kayak: /kayak/i, sunrise: /sunrise|kunjapuri/i, waterfall: /waterfall|neer/i,
  yoga: /yoga/i, aarti: /aarti/i, camp: /camp|bonfire/i, sights: /cafe|café|beatles|jhula|sightsee/i,
};
// Placement priority (RAFT = the chosen rafting stretch)
export const ORDER = ['RAFT', 'bungee', 'swing', 'kayak', 'kunja', 'yoga', 'camp', 'neer', 'aarti', 'beatles', 'lj'];

export const CHANNELS = {
  plan: { label: 'Plan response', mins: 30, code: 'PLAN' },
  call: { label: 'Missed call', mins: 15, code: 'CALL' },
  whatsapp: { label: 'WhatsApp', mins: 60, code: 'WA' },
  instagram: { label: 'Instagram DM', mins: 60, code: 'IG' },
  chat: { label: 'Website chat', mins: 60, code: 'CHAT' },
  email: { label: 'Email', mins: 240, code: 'MAIL' },
};
export const STATUSES = { new: 'New', progress: 'In progress', waiting: 'Waiting on customer', resolved: 'Resolved' };
export const ASSIGNEES = ['Unassigned', 'Front desk', 'Bookings team', 'Rafting desk', 'Me'];

export const SIM_TICKETS = [
  { channel: 'call', name: 'Unknown caller', phone: '98100 00001', summary: 'Missed call on the office number. No message left.' },
  { channel: 'whatsapp', name: 'Priya', phone: '98100 00002', summary: 'Hi, rafting price for 8 people this Sunday? Do you give pickup from Laxman Jhula?' },
  { channel: 'call', name: 'Amit (booked bungee last month)', phone: '98100 00003', summary: 'Two missed calls in 10 minutes.' },
  { channel: 'whatsapp', name: 'Neha', phone: '98100 00004', summary: 'We are 4 friends from Chandigarh, 3 days, want rafting and camping. Budget around 3000 each.' },
  { channel: 'email', name: 'HR team, Gurugram company', phone: '', summary: 'Team offsite for 40 people in February. Need a rafting + camping quote.' },
];

// Example FAQs. Most are sample operator policies: replace with the operator's real answers.
export const SEED_FAQS = [
  { id: 'f1', q: 'Can non-swimmers do rafting?', a: "Yes. Swimming isn't required on our stretches. Everyone wears a certified life jacket and helmet, and a trained guide is on every raft." },
  { id: 'f2', q: 'What should we carry for rafting?', a: 'Quick-dry clothes, a spare set to change into, sandals or floaters with a back strap, sunscreen and a photo ID.' },
  { id: 'f3', q: 'Are there age or weight limits for bungee?', a: 'Yes: for the 83 m bungee the limits are 12 to 45 years and 40 to 110 kg. Anyone outside them can do the giant swing in the same trip.' },
  { id: 'f4', q: 'Is photo/video included?', a: 'It depends on the operator you choose. The plan shows the video price for each option, so you can compare.' },
  { id: 'f5', q: 'What happens if rafting is cancelled because of the river?', a: 'If the authorities close the river, we move your rafting to another day. If no day works, you get a full refund for that activity.' },
  { id: 'f6', q: 'How do we pay and confirm?', a: "Reply YES to the plan and we'll send a UPI payment link to hold your slots. Each person can pay their own share." },
];

export const SAMPLE_ENQUIRY =
  'Hi! We are 5 friends coming from Delhi by car, leaving at 6am on Friday. 5 days in Rishikesh, staying in Tapovan. Want rafting, bungee, a sunrise trek, waterfall and the Ganga aarti. One of us is 118 kg, can he do bungee? — Rohan';
