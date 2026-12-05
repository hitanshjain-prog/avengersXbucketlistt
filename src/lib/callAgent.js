// AI phone agent: answers the call, works through the lead form one question at a time,
// reads the plan back, and books it on the call. Hands over to staff when it can't help.
// Plain code so it behaves the same every time. The browser demo and the real phone line
// (server/index.js, via Twilio) both run this same file.
import { STAYS, ORIGINS, INTERESTS, SEED_FAQS, ACTIVITIES, STAY_LIST, PLACES, drive } from '../data/catalog.js';
import { extract, QUESTIONS } from './extract.js';
import { buildPlan, summarize, rupees, shortName, fmtTime, lineFor } from './planner.js';

// Languages the agent can speak. sr = speech recognition, tts = voice. Hinglish is Hindi in Roman script.
export { ASK, HI_NAME, HI_ACT, stayLabel };
export const LANGS = {
  en: { label: 'English', sr: 'en-IN', tts: 'en-IN' },
  hi: { label: 'हिंदी', sr: 'hi-IN', tts: 'hi-IN' },
  hg: { label: 'Hinglish', sr: 'en-IN', tts: 'en-IN' },
};

const ASK = {
  en: {
    start: 'Which date are you coming?', days: 'How many days?', depart: 'What time do you leave on the last day?',
    origin: 'Which city are you coming from?', leave: 'What time will you leave from there?', stay: 'Where are you staying? Tapovan, Laxman Jhula, Ram Jhula or Shivpuri?',
    name: 'May I have your name?', size: 'How many people?', members: 'Everyone’s age, and weight for anyone doing bungee?', interests: 'Which activities? Rafting, bungee, swing, camping, aarti?',
    stretch: '9, 16 or 24 kilometre rafting?', budget: 'Budget per person?', pickup: 'Need pickup or drop?', food: 'Any food preference, veg or Jain?', notes: 'Any non-swimmer, child or health concern?',
  },
  hi: {
    start: 'किस तारीख को आ रहे हैं?', days: 'कितने दिन रुकेंगे?', depart: 'आखिरी दिन कितने बजे निकलना है?',
    origin: 'किस शहर से आ रहे हैं?', leave: 'वहाँ से कितने बजे निकलेंगे?', stay: 'कहाँ ठहरेंगे? तपोवन, लक्ष्मण झूला, राम झूला या शिवपुरी?',
    name: 'आपका नाम?', size: 'कितने लोग हैं?', members: 'सबकी उम्र, और बंजी वालों का वज़न?', interests: 'कौन-सी एक्टिविटी? राफ्टिंग, बंजी, स्विंग, कैंपिंग, आरती?',
    stretch: 'राफ्टिंग 9, 16 या 24 किलोमीटर?', budget: 'प्रति व्यक्ति बजट?', pickup: 'पिकअप या ड्रॉप चाहिए?', food: 'खाने में वेज या जैन?', notes: 'कोई नॉन-स्विमर, बच्चा या हेल्थ की बात?',
  },
  hg: {
    start: 'Kis date ko aa rahe ho?', days: 'Kitne din ke liye?', depart: 'Last day kitne baje nikalna hai?',
    origin: 'Kis city se aa rahe ho?', leave: 'Wahan se kitne baje niklenge?', stay: 'Kahan ruk rahe ho? Tapovan, Laxman Jhula, Ram Jhula ya Shivpuri?',
    name: 'Aapka naam?', size: 'Kitne log ho?', members: 'Sabki age, aur bungee walon ka weight?', interests: 'Kaunsi activities? Rafting, bungee, swing, camping, aarti?',
    stretch: 'Rafting 9, 16 ya 24 km?', budget: 'Per person budget kitna hai?', pickup: 'Pickup ya drop chahiye?', food: 'Khane mein veg ya Jain?', notes: 'Koi non-swimmer, bachcha ya health issue?',
  },
};

// Everything else the agent says, in each language
const SAY = {
  hello: { en: (b, n) => `Namaste${n ? ' ' + n : ''}! This is ${b}. What would you like to book?`, hi: (b, n) => `नमस्ते${n ? ' ' + n + ' जी' : ''}! ${b} से बात कर रहे हैं। बताइए, क्या बुक करना है?`, hg: (b, n) => `Namaste${n ? ' ' + n + ' ji' : ''}! ${b} se baat kar rahe hain. Bataiye, kya book karna hai?` },
  callback: { en: (b, n) => `Hi${n ? ' ' + n : ''}, ${b} here. We missed your call. Planning a Rishikesh trip?`, hi: (b, n) => `नमस्ते${n ? ' ' + n : ''}, ${b} से। आपकी कॉल छूट गई थी। ऋषिकेश ट्रिप प्लान कर रहे हैं?`, hg: (b, n) => `Hi${n ? ' ' + n : ''}, ${b} se. Aapki call miss ho gayi thi. Rishikesh trip plan kar rahe ho?` },
  start: { en: 'I can plan and book your Rishikesh trip: rafting, bungee, camping and more. A few quick questions.', hi: 'मैं आपका ऋषिकेश ट्रिप प्लान और बुक कर सकती हूँ: राफ्टिंग, बंजी, कैंपिंग और बहुत कुछ। बस कुछ सवाल।', hg: 'Main aapka Rishikesh trip plan aur book kar sakti hoon: rafting, bungee, camping aur bahut kuch. Bas kuch sawaal.' },
  got: { en: (x) => `Got it: ${x}.`, hi: (x) => `ठीक है: ${x}।`, hg: (x) => `Theek hai: ${x}.` },
  thanks: { en: (n) => `Thanks ${n}.`, hi: (n) => `धन्यवाद ${n} जी।`, hg: (n) => `Thanks ${n} ji.` },
  sorry: { en: 'Sorry, I didn’t catch that.', hi: 'माफ़ कीजिए, समझ नहीं आया।', hg: 'Sorry, samajh nahi aaya.' },
  human: { en: 'Connecting you to our team now. They can see everything you told me.', hi: 'अभी टीम से जोड़ रही हूँ। आपने जो बताया, सब उन्हें दिख रहा है।', hg: 'Abhi team se connect kar rahi hoon. Aapne jo bataya, sab unhe dikh raha hai.' },
  manage: { en: 'Sure. Your booking ID or activity date, and what should change?', hi: 'ज़रूर। बुकिंग ID या तारीख, और क्या बदलना है?', hg: 'Zaroor. Booking ID ya date, aur kya change karna hai?' },
  managed: { en: 'Noted as a priority for the bookings team. You’ll get a WhatsApp update within 15 minutes.', hi: 'बुकिंग टीम को प्राथमिकता से भेज दिया। 15 मिनट में WhatsApp पर अपडेट मिलेगा।', hg: 'Booking team ko priority pe bhej diya. 15 minute mein WhatsApp pe update milega.' },
  plan: { en: (d) => `Your plan: ${d}.`, hi: (d) => `आपका प्लान: ${d}।`, hg: (d) => `Aapka plan: ${d}.` },
  day: { en: (i, a) => `Day ${i}: ${a.join(', ')}`, hi: (i, a) => `दिन ${i}: ${a.join(', ')}`, hg: (i, a) => `Day ${i}: ${a.join(', ')}` },
  swing: { en: 'Bungee has a 110 kg limit, so one person does the giant swing instead.', hi: 'बंजी की सीमा 110 kg है, इसलिए एक व्यक्ति जायंट स्विंग करेंगे।', hg: 'Bungee ki limit 110 kg hai, toh ek person giant swing karega.' },
  over: { en: ' A little over budget; I can drop an activity.', hi: ' बजट से थोड़ा ज़्यादा है, एक एक्टिविटी हटा सकती हूँ।', hg: ' Budget se thoda zyada hai, ek activity hata sakti hoon.' },
  price: { en: (t, p, o) => `Total ${t}, ${p} per person.${o} Shall I hold these seats for you?`, hi: (t, p, o) => `कुल ${t}, ${p} प्रति व्यक्ति।${o} ये सीटें होल्ड कर दूँ?`, hg: (t, p, o) => `Total ${t}, ${p} per person.${o} Ye seats hold kar doon?` },
  booked: { en: (id) => `Done! Booking ID ${id}. Slots held for 2 hours, payment link and plan sent on WhatsApp. See you in Rishikesh!`, hi: (id) => `हो गया! बुकिंग ID ${id}। स्लॉट 2 घंटे होल्ड हैं, पेमेंट लिंक और प्लान WhatsApp पर भेज दिया। ऋषिकेश में मिलते हैं!`, hg: (id) => `Ho gaya! Booking ID ${id}. Slots 2 ghante hold hain, payment link aur plan WhatsApp pe bhej diya. Rishikesh mein milte hain!` },
  change: { en: 'No problem. Change the dates, activities or number of people?', hi: 'कोई बात नहीं। तारीख, एक्टिविटी या लोग, क्या बदलना है?', hg: 'Koi baat nahi. Date, activities ya log, kya change karna hai?' },
  unplaced: { en: (x) => `No seats or time left for ${x} on those dates; I can try other dates.`, hi: (x) => `उन तारीखों पर ${x} के लिए सीट या समय नहीं बचा; दूसरी तारीख देख सकती हूँ।`, hg: (x) => `Un dates pe ${x} ke liye seats ya time nahi bacha; doosri date dekh sakti hoon.` },
  nothing: { en: 'Nothing fits those dates (full or not enough time).', hi: 'उन तारीखों पर कुछ फ़िट नहीं हो रहा (भरा है या समय कम है)।', hg: 'Un dates pe kuch fit nahi ho raha (full hai ya time kam hai).' },
  swapped: { en: (a, b) => `The ${a} rafting has no seats left for your group then, so I’ve put you on the ${b} stretch.`, hi: (a, b) => `${a} राफ्टिंग में आपके ग्रुप के लिए सीट नहीं बची, इसलिए ${b} रखा है।`, hg: (a, b) => `${a} rafting mein aapke group ke liye seats nahi bachi, isliye ${b} rakha hai.` },
  confirmAgain: { en: 'Shall I hold the slots?', hi: 'स्लॉट होल्ड कर दूँ?', hg: 'Slots hold kar doon?' },
  yesNo: { en: 'Should I book it, yes or no?', hi: 'बुक कर दूँ, हाँ या नहीं?', hg: 'Book kar doon, haan ya nahi?' },
};
// Live seat inventory, set by the chat page before each turn: { 'raft16|2026-12-12|08:30': { capacity, held } }
let CTX = {};
export function setContext(c) { CTX = c || {}; }
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toMinutes = (t) => { const [h, m] = String(t || '06:00').split(':').map(Number); return h * 60 + (m || 0); };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function issueLines(c, issues) {
  const L = c.lang, fmt = (iso) => new Date(iso + 'T00:00').toLocaleDateString(L === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  return (issues || []).map((x) => {
    const [k, v] = x.split(':');
    if (k === 'size0') return { en: 'The group needs at least 1 person.', hi: 'ग्रुप में कम से कम 1 व्यक्ति होना चाहिए।', hg: 'Group mein kam se kam 1 person hona chahiye.' }[L];
    if (k === 'big') return { en: `For ${v} people our team prepares a group quote; I’ve flagged it for them. I’ll plan for up to 40 for now.`, hi: `${v} लोगों के लिए हमारी टीम ग्रुप कोटेशन बनाएगी; मैंने उन्हें बता दिया है। अभी 40 तक का प्लान बनाती हूँ।`, hg: `${v} logon ke liye team group quote banayegi; maine unhe bata diya. Abhi 40 tak ka plan banati hoon.` }[L];
    if (k === 'days0') return { en: 'The trip needs at least 1 day.', hi: 'ट्रिप कम से कम 1 दिन की होनी चाहिए।', hg: 'Trip kam se kam 1 din ki honi chahiye.' }[L];
    if (k === 'days7') return { en: `I can plan up to 7 days at a time, so I’ve planned 7 (you said ${v}).`, hi: `एक बार में 7 दिन तक का प्लान बनता है, इसलिए 7 दिन रखे हैं।`, hg: `Ek baar mein 7 din tak plan hota hai, isliye 7 rakhe hain.` }[L];
    if (k === 'past') return { en: 'That date has already passed. Please pick today or a later date.', hi: 'वह तारीख निकल चुकी है। आज या आगे की तारीख बताइए।', hg: 'Wo date nikal chuki hai. Aaj ya aage ki date batao.' }[L];
    if (k === 'far') return { en: `Bookings are open until ${fmt(v)}. Please pick a date before that.`, hi: `बुकिंग ${fmt(v)} तक खुली है। उससे पहले की तारीख बताइए।`, hg: `Booking ${fmt(v)} tak khuli hai. Usse pehle ki date batao.` }[L];
    if (k === 'budget') return { en: 'That budget doesn’t look right; please give an amount per person, like 2000.', hi: 'बजट सही नहीं लग रहा; प्रति व्यक्ति रकम बताइए, जैसे 2000।', hg: 'Budget sahi nahi lag raha; per person amount batao, jaise 2000.' }[L];
    return null;
  }).filter(Boolean);
}

const TRAVEL_ASK = { en: 'How are you travelling: car, bike, bus, train or flight?', hi: 'कैसे आ रहे हैं: कार, बाइक, बस, ट्रेन या फ्लाइट?', hg: 'Kaise aa rahe ho: car, bike, bus, train ya flight?' };
// Where the trip clock starts for each way of travelling
export function resolveOrigin(s) {
  const city = s.cityKey || s.origin, o = ORIGINS[city] || ORIGINS.other;
  if (city === 'local') return 'local';
  if (s.travel === 'flight') return city === 'dehradunAir' ? city : 'dehradunAir';
  if (s.travel === 'train') return 'trainHub';
  if (s.travel === 'bus') return 'busHub';
  if (['car', 'bike', 'taxi'].includes(s.travel)) return o.mode === 'flight' || city === 'other' ? 'reach' : city;
  return city;
}
export function askText(c, k) {
  const L = c.lang, s = c.state, nm = s.originName || (ORIGINS[s.cityKey || s.origin] || ORIGINS.other).short;
  if (k === 'travel') return TRAVEL_ASK[L];
  if (k === 'leave') {
    const o = resolveOrigin(s);
    if (o === 'dehradunAir') return { en: 'What time does your flight land at Dehradun?', hi: 'आपकी फ्लाइट देहरादून कितने बजे उतरेगी?', hg: 'Flight Dehradun kitne baje land karegi?' }[L];
    if (o === 'trainHub') return { en: 'What time does your train reach Haridwar (or Rishikesh)?', hi: 'आपकी ट्रेन हरिद्वार (या ऋषिकेश) कितने बजे पहुँचेगी?', hg: 'Train Haridwar (ya Rishikesh) kitne baje pahunchegi?' }[L];
    if (o === 'busHub') return { en: 'What time does your bus reach Rishikesh?', hi: 'आपकी बस ऋषिकेश कितने बजे पहुँचेगी?', hg: 'Bus Rishikesh kitne baje pahunchegi?' }[L];
    if (o === 'reach') return { en: 'What time do you expect to reach Rishikesh on day 1?', hi: 'पहले दिन ऋषिकेश कितने बजे पहुँचेंगे?', hg: 'Pehle din Rishikesh kitne baje pahunchoge?' }[L];
    return { en: `What time will you leave ${nm}?`, hi: `${nm} से कितने बजे निकलेंगे?`, hg: `${nm} se kitne baje niklenge?` }[L];
  }
  if (k === 'stay') return { en: 'Where are you staying? Type your hotel, hostel or address (or “not decided”) and I’ll work out the real distance and drive time to each activity.', hi: 'आप कहाँ ठहरेंगे? होटल, हॉस्टल या पता लिखें (या “not decided”), मैं हर एक्टिविटी तक की असली दूरी और समय बता दूँगी।', hg: 'Kahan ruk rahe ho? Hotel, hostel ya address likho (ya “not decided”), main har activity tak ki real distance aur time bata dungi.' }[L];
  return ASK[L][k];
}
// A short, useful tip once we know how they travel
function travelTip(s, L) {
  const known = s._stayKnown, o = resolveOrigin(s), stay = known ? stayLabel(s) : 'Rishikesh', toStay = (from) => (known ? drive(from, s.stay) : 0);
  const city = s.originName || (ORIGINS[s.cityKey] || {}).short || '';
  const road = ORIGINS[s.cityKey]?.mode === 'road' || ['delhi', 'chandigarh', 'dehradun', 'haridwar'].includes(s.cityKey);
  const T = {
    flight: { en: `Fly into Dehradun (Jolly Grant). From the airport it’s about ${45 + toStay('tapovan')} min by taxi to ${stay}.`, hi: `देहरादून (जॉली ग्रांट) की फ्लाइट लें। एयरपोर्ट से ${stay} टैक्सी से लगभग ${45 + toStay('tapovan')} मिनट।`, hg: `Dehradun (Jolly Grant) ki flight lo. Airport se ${stay} taxi se lagbhag ${45 + toStay('tapovan')} min.` },
    train: { en: `Most trains stop at Haridwar; a few run to Yog Nagari Rishikesh. From Haridwar it’s about ${45 + toStay('tapovan')} min by taxi to ${stay}.`, hi: `ज़्यादातर ट्रेनें हरिद्वार रुकती हैं, कुछ योग नगरी ऋषिकेश तक जाती हैं। हरिद्वार से ${stay} टैक्सी से लगभग ${45 + toStay('tapovan')} मिनट।`, hg: `Zyada trains Haridwar rukti hain, kuch Yog Nagari Rishikesh tak jaati hain. Haridwar se ${stay} taxi se lagbhag ${45 + toStay('tapovan')} min.` },
    bus: { en: `Buses stop at the Rishikesh bus stand (ISBT). ${stay} is about ${15 + toStay('tapovan')} min from there by auto or taxi.`, hi: `बसें ऋषिकेश बस अड्डे (ISBT) पर रुकती हैं। वहाँ से ${stay} ऑटो/टैक्सी से लगभग ${15 + toStay('tapovan')} मिनट।`, hg: `Bus Rishikesh bus stand (ISBT) pe rukti hai. Wahan se ${stay} auto/taxi se lagbhag ${15 + toStay('tapovan')} min.` },
    near: { en: `By road from ${city} it’s about ${Math.round((ORIGINS[s.cityKey]?.mins || 360) / 30) / 2} h. Start early to avoid traffic near Haridwar.`, hi: `${city} से सड़क से लगभग ${Math.round((ORIGINS[s.cityKey]?.mins || 360) / 30) / 2} घंटे। हरिद्वार के पास ट्रैफ़िक से बचने के लिए जल्दी निकलें।`, hg: `${city} se road se lagbhag ${Math.round((ORIGINS[s.cityKey]?.mins || 360) / 30) / 2} ghante. Haridwar ke paas traffic se bachne ke liye jaldi niklo.` },
    far: { en: `${city} to Rishikesh by road is a long trip (a day or more), so I’ll plan from when you arrive.`, hi: `${city} से ऋषिकेश सड़क से लंबा सफ़र है (एक दिन या ज़्यादा), इसलिए पहुँचने के समय से प्लान करूँगी।`, hg: `${city} se Rishikesh road se lamba safar hai (ek din ya zyada), isliye pahunchne ke time se plan karungi.` },
  };
  const key = s.travel === 'flight' ? 'flight' : s.travel === 'train' ? 'train' : s.travel === 'bus' ? 'bus' : o === 'reach' ? 'far' : road ? 'near' : null;
  let tip = key ? T[key][L] : '';
  if (s.travel === 'bike' && tip) tip += { en: ' Hill roads after Haridwar: ride carefully.', hi: ' हरिद्वार के बाद पहाड़ी रास्ता है, ध्यान से चलाएँ।', hg: ' Haridwar ke baad pahadi raasta hai, dhyaan se chalana.' }[L];
  return tip;
}
const stayLabel = (s) => s.stay === 'otherStay' ? s.stayName || 'your stay' : STAYS[s.stay] || s.stay;

export const say = (lang, k, ...a) => { const v = SAY[k][lang] ?? SAY[k].en; return typeof v === 'function' ? v(...a) : v; };

const HI_NAME = {
  delhi: 'दिल्ली', dehradunAir: 'देहरादून एयरपोर्ट', dehradun: 'देहरादून', haridwar: 'हरिद्वार', chandigarh: 'चंडीगढ़', local: 'ऋषिकेश',
  tapovan: 'तपोवन', lj: 'लक्ष्मण झूला', rj: 'राम झूला', shivpuri: 'शिवपुरी कैंप', rafting: 'राफ्टिंग', bungee: 'बंजी', swing: 'जायंट स्विंग', kayak: 'कयाकिंग',
  sunrise: 'सूर्योदय ट्रिप', waterfall: 'झरना ट्रेक', yoga: 'योग', aarti: 'गंगा आरती', camp: 'कैंप नाइट', sights: 'घूमना और कैफ़े',
};
const HI_ACT = {
  'River rafting': 'रिवर राफ्टिंग', 'Bungee jump': 'बंजी जंप', 'Giant swing': 'जायंट स्विंग', 'Kayaking intro session': 'कयाकिंग', 'Kunjapuri temple sunrise': 'कुंजापुरी सूर्योदय',
  'Morning yoga by the Ganga': 'गंगा किनारे योग', 'Neer Garh waterfall hike': 'नीर गढ़ झरना', 'Beatles Ashram': 'बीटल्स आश्रम', 'Laxman Jhula walk & cafés': 'लक्ष्मण झूला सैर',
  'Ganga Aarti': 'गंगा आरती', 'Riverside camp dinner & bonfire': 'कैंप डिनर और अलाव',
};

// Hindi speech recognition returns Devanagari. Turn the words that matter into the
// Roman forms the extractor already understands.
const DEV = [
  ['राफ्टिंग|राफटिंग', 'rafting'], ['बंजी|बन्जी', 'bungee'], ['स्विंग|झूला झूलना', 'swing'], ['कैंपिंग|कैम्पिंग|कैंप|कैम्प', 'camp'], ['आरती', 'aarti'], ['योग', 'yoga'],
  ['कयाकिंग', 'kayak'], ['झरना|झरने', 'waterfall'], ['सूर्योदय|सनराइज', 'sunrise'],
  ['दिल्ली', 'delhi'], ['मुंबई|मुम्बई|बम्बई', 'mumbai'], ['बैंगलोर|बेंगलुरु|बंगलौर', 'bangalore'], ['जयपुर', 'jaipur'], ['राजस्थान', 'rajasthan'], ['लखनऊ', 'lucknow'],
  ['उत्तर प्रदेश', 'uttar pradesh'], ['कोलकाता|कलकत्ता', 'kolkata'], ['चेन्नई', 'chennai'], ['हैदराबाद', 'hyderabad'], ['पुणे', 'pune'], ['अहमदाबाद', 'ahmedabad'],
  ['गुजरात', 'gujarat'], ['पटना', 'patna'], ['बिहार', 'bihar'], ['भोपाल', 'bhopal'], ['इंदौर', 'indore'], ['पंजाब', 'punjab'], ['हरियाणा', 'haryana'],
  ['केरल', 'kerala'], ['गोवा', 'goa'], ['आगरा', 'agra'], ['मेरठ', 'meerut'], ['वाराणसी|बनारस', 'varanasi'], ['नोएडा', 'noida'], ['गुड़गांव|गुरुग्राम', 'gurgaon'], ['देहरादून', 'dehradun'], ['हरिद्वार', 'haridwar'], ['चंडीगढ़', 'chandigarh'], ['तपोवन', 'tapovan'], ['लक्ष्मण झूला|लक्ष्मण', 'Laxman Jhula'],
  ['राम झूला', 'Ram Jhula'], ['शिवपुरी', 'Shivpuri'], ['ऋषिकेश', 'rishikesh'],
  ['लोग|लोगों|जने|दोस्त', 'people'], ['दिन|दिनों', 'days'], ['रात', 'nights'], ['आज', 'today'], ['कल', 'tomorrow'], ['परसों', 'day after'],
  ['हज़ार|हजार', 'thousand'], ['बजट', 'budget'], ['प्रति व्यक्ति|पर पर्सन|हर एक', 'each'], ['किलो', 'kg'], ['साल', 'years'], ['बजे', 'baje'],
  ['हाँ|हां|हा जी|जी हाँ|ठीक है|कर दो|कर दीजिए', 'yes'], ['नहीं|नही|मत', 'no'], ['बदलना|बदलो', 'change'], ['कैंसल|रद्द', 'cancel'], ['किसी से बात|इंसान|आदमी से बात', 'talk to a person'],
  ['सोमवार', 'monday'], ['मंगलवार', 'tuesday'], ['बुधवार', 'wednesday'], ['गुरुवार', 'thursday'], ['शुक्रवार', 'friday'], ['शनिवार', 'saturday'], ['रविवार', 'sunday'],
  ['एक', '1'], ['दो', '2'], ['तीन', '3'], ['चार', '4'], ['पांच|पाँच', '5'], ['छह|छः', '6'], ['सात', '7'], ['आठ', '8'], ['नौ', '9'], ['दस', '10'],
  ['से', ' from'], ['में', ' in'],
];
const DEV_RE = DEV.map(([a, b]) => [new RegExp(a, 'g'), ` ${b} `]);
export function romanize(text) {
  if (!/[ऀ-ॿ]/.test(text)) return text;
  let t = text.replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  for (const [re, b] of DEV_RE) t = t.replace(re, b);
  t = t.replace(/(\d+)\s+thousand/g, (_, n) => String(+n * 1000));
  t = t.replace(/\bin\s+(Laxman Jhula|Ram Jhula|tapovan|Shivpuri)/i, 'staying in $1').replace(/\b(Laxman Jhula|Ram Jhula|tapovan|Shivpuri)\s+in\b/i, 'staying in $1');
  t = t.replace(/(\w[\w ]*?)\s+from\b/i, 'from $1');
  return t.replace(/[ऀ-ॿ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const YES = /\b(yes|yeah|yep|sure|ok(ay)?|confirm|book it|go ahead|please do|haan|han|ha|ji|theek|thik|kar do|kardo|done)\b/i;
const NO = /\b(no|nope|not yet|change|wait|nahi|nahin|mat)\b/i;
const HUMAN = /\b(talk|speak|connect|transfer|baat)\b[^.?!]*\b(human|person|someone|agent|manager|staff|team|insaan|kisi)\b|\b(real person|human being|insaan|kisi se baat|call me back)\b/i;
const MANAGE = /\b(cancel|refund|reschedul\w*|change my booking|existing booking|booking id|already booked|postpone)\b/i;
const HINGLISH = /\b(hai|hain|karni|karna|chahiye|namaste|kitne|kitna|log|din|aur|nahi|haan|kal|mein|se|aa rahe|ho|hum|humko|mujhe|bhai)\b/gi;

const fmtDate = (iso, lang) => new Date(iso + 'T00:00').toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

// allowed: languages the operator allows; lang: the one to start in
export function newCall({ base, askKeys, lang = 'en', allowed = ['en', 'hi', 'hg'], direction = 'in', phone, name, greeting, business = 'Ganga Adventures' }) {
  const keys = ['name', ...askKeys.filter((k) => k !== 'name')];
  const order = ['name', ...QUESTIONS.map((q) => q.key).filter((k) => k !== 'name' && keys.includes(k))];
  if (!allowed.includes(lang)) lang = allowed[0] || 'en';
  const fields = name ? { name: { src: 'profile', quote: name } } : {};
  const open = direction === 'out' ? say(lang, 'callback', business, name) : (greeting?.trim() || say(lang, 'hello', business, name ? String(name).split(' ')[0] : ''));
  return { phase: 'intent', lang, allowed, order, state: { ...base, name: name || '' }, meta: { fields, text: '', questions: [] }, lastKey: null, misses: 0, phone, direction, says: [open], booking: null, outcome: null };
}

// Follow the caller's language, within what the operator allows
function detectLang(c, raw) {
  const ok = (l) => c.allowed.includes(l);
  if (/[ऀ-ॿ]/.test(raw)) return ok('hi') ? 'hi' : ok('hg') ? 'hg' : c.lang;
  const hits = new Set((raw.match(HINGLISH) || []).map((w) => w.toLowerCase())).size;
  if (hits >= 2 && c.lang === 'en') return ok('hg') ? 'hg' : ok('hi') ? 'hi' : c.lang;
  const words = raw.split(/\s+/).length;
  if (hits === 0 && words >= 5 && c.lang !== 'en' && ok('en') && /\b(the|is|are|we|want|please|would|from|for)\b/i.test(raw)) return 'en';
  return c.lang;
}

// Pull details from one caller turn. Bare answers ("5", "Tapovan", "7am") count for the question just asked.
export function hear(text, lastKey) {
  const f = extract(text);
  const t = text.trim(), r = (re) => t.match(re);
  let m;
  if (lastKey === 'size' && !f.size && (m = r(/(-?\d{1,4})/))) f.size = { value: +m[1], quote: m[0] };
  if (lastKey === 'days' && !f.days && (m = r(/(-?\d{1,3})/))) f.days = { value: +m[1], quote: m[0] };
  if (lastKey === 'budget' && !f.budget && (m = r(/(-?\s*\d[\d,]*)\s*(k|thousand|hazaar|hazar)?/i))) f.budget = { value: { amount: +m[1].replace(/[,\s]/g, '') * (m[2] ? 1000 : 1), per: true }, quote: m[0] };
  if ((lastKey === 'leave' || lastKey === 'depart') && !f[lastKey] && (m = r(/(\d{1,2})(?::(\d\d))?\s*(am|pm|baje)?/i))) {
    const h = +m[1] + (/pm/i.test(m[3] || '') && +m[1] < 12 ? 12 : 0); f[lastKey] = { value: `${String(h).padStart(2, '0')}:${m[2] || '00'}`, quote: m[0] };
  }
  if (lastKey === 'stay') {
    delete f.origin; // "Haridwar" here is where they stay, not where they come from
    if (!f.stay) for (const [nm, k] of STAY_LIST) if ((m = r(new RegExp(`\\b${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')))) { f.stay = { value: k, quote: m[0] }; break; }
    if (!f.stay && /\b(not (yet )?(decided|booked|sure|fixed)|undecided|don'?t know|pata nahi|abhi nahi|no idea|tbd|not yet)\b/i.test(t)) f.stay = { value: 'tapovan', quote: 'not decided yet', undecided: true };
    const place = t.replace(/^(staying (in|at|near)|in|at|near|hotel in|hotel near)\s+/i, '').replace(/\s+(mein|me|main)(\s+.*)?$/i, '').replace(/[.!]$/, '').trim();
    if (!f.stay && /^[\p{L}\p{N} .,'&-]{3,60}$/u.test(place) && /\p{L}{3}/u.test(place) && !/^(yes|no|ok|haan|nahi|not sure|pata nahi|don'?t know|not decided|abhi nahi)$/i.test(place)) f.stay = { value: 'otherStay', quote: place };
    if (!f.stay && /\b(not (yet )?(decided|booked|sure)|don'?t know|pata nahi|abhi nahi|no idea)\b/i.test(t)) f.stay = { value: 'tapovan', quote: 'not decided yet', undecided: true };
  }
  if (lastKey === 'origin') delete f.stay;
  if (lastKey === 'leave' && !f.leave && /\b(early morning|subah)\b/i.test(t)) f.leave = { value: '06:00', quote: t };
  if (lastKey === 'leave' && !f.leave && /\b(morning)\b/i.test(t)) f.leave = { value: '08:00', quote: t };
  if (lastKey === 'leave' && !f.leave && /\b(afternoon|dopahar|noon)\b/i.test(t)) f.leave = { value: '13:00', quote: t };
  if (lastKey === 'leave' && !f.leave && /\b(evening|shaam)\b/i.test(t)) f.leave = { value: '17:00', quote: t };
  if (lastKey === 'leave' && !f.leave && /\b(night|raat)\b/i.test(t)) f.leave = { value: '21:00', quote: t };
  if (lastKey === 'origin' && !f.origin && (m = r(/\b(rishikesh|yahin|here)\b/i))) f.origin = { value: 'local', quote: m[0] };
  else if (lastKey === 'origin' && !f.origin && /^[\p{L} .'-]{3,40}$/u.test(t.replace(/^(from|coming from|we are from|i am from|main|hum)\s+/i, '').replace(/\s+(se|from)$/i, '').replace(/[.!]$/, '')) && !/^(yes|no|ok|haan|nahi|not sure|pata nahi)$/i.test(t))
    f.origin = { value: 'other', quote: t.replace(/^(from|coming from|we are from|i am from)\s+/i, '').replace(/\s+(se|from)$/i, '').replace(/[.!]$/, '') };
  if (lastKey === 'name' && !f.name && !f.stay && !f.origin && !f.interests && !/^(yes|no|ok|haan|nahi|hi|hello)\b/i.test(t) && !Object.values(STAYS).some((x) => new RegExp(`^${x.split(' ')[0]}\\b`, 'i').test(t)) && (m = r(/^(?:it'?s |this is |main |mera naam |naam )?([A-Za-z]{3,})(?: here| hai| hoon| bol rah\w+ h\w+)?[.!]?$/i))) f.name = { value: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), quote: m[0] };
  if (lastKey === 'stay' || lastKey === 'pickup') delete f.interests; // "Laxman Jhula" here is a place, not sightseeing
  if (lastKey === 'pickup' && !f.pickup && NO.test(t)) f.pickup = { value: 'Not needed', quote: t };
  if (lastKey === 'notes' && !f.notes && NO.test(t)) f.notes = { value: 'None', quote: t };
  if (lastKey === 'food' && !f.food && NO.test(t)) f.food = { value: 'No preference', quote: t };
  return f;
}

// Write what was heard into the form; later answers replace earlier ones
const WINDOW_DAYS = 36; // how far ahead bookings are open
const isoToday = () => isoDay(new Date());
export function merge(c, found) {
  const s = { ...c.state }, fields = { ...c.meta.fields }, got = [], issues = [];
  // Check answers before accepting them
  if (found.size) {
    const v = found.size.value;
    if (!(v >= 1)) { issues.push('size0'); delete found.size; }
    else if (v > 40) { issues.push('big:' + v); found.size.value = Math.min(v, 40); }
  }
  if (found.days) {
    const v = found.days.value;
    if (!(v >= 1)) { issues.push('days0'); delete found.days; }
    else if (v > 7) { issues.push('days7:' + v); found.days.value = 7; }
  }
  if (found.start) {
    const last = isoDay(new Date(Date.now() + WINDOW_DAYS * 864e5));
    if (found.start.value < isoToday()) { issues.push('past'); delete found.start; }
    else if (found.start.value > last) { issues.push('far:' + last); delete found.start; }
  }
  if (found.budget && !(found.budget.value.amount >= 100)) { issues.push('budget'); delete found.budget; }
  const set = (k, patch, quote) => { Object.assign(s, patch); fields[k] = { src: 'call', quote }; got.push(k); };
  for (const k of ['name', 'start', 'days', 'depart', 'origin', 'leave', 'stay', 'stretch', 'budget', 'pickup', 'food', 'notes']) if (found[k]) set(k, { [k]: found[k].value }, found[k].quote);
  if (found.origin) s.cityKey = found.origin.value;
  if (found.travel) set('travel', { travel: found.travel.value }, found.travel.quote);
  if (found.stay) { s.stayName = found.stay.value === 'otherStay' ? found.stay.quote.replace(/\b\w/g, (x) => x.toUpperCase()) : null; s._undecided = !!found.stay.undecided; }
  if (found.origin && ['local', 'dehradunAir'].includes(found.origin.value)) s.originName = null;
  else if (found.origin) { const nm = found.origin.quote.replace(/^(from|se)\s+/i, '').replace(/\s+(se|from)$/i, '').trim(); s.originName = nm.replace(/\b\w/g, (x) => x.toUpperCase()); }
  const had = s.interests.join();
  // Activities add up over the call ("rafting" now, "and the aarti" later)
  if (found.interests) set('interests', { interests: [...new Set([...(fields.interests?.src === 'call' ? s.interests : []), ...found.interests.value])] }, found.interests.quote);
  if (found.interests && s.interests.join() === had && c.meta.fields.interests) got.splice(got.indexOf('interests'), 1);
  if (found.size) set('size', { size: found.size.value }, found.size.quote);
  const members = Array.from({ length: Math.min(40, s.size) }, (_, i) => s.members[i] || { a: 25, w: 70 });
  for (const [key, attr] of [['ages', 'a'], ['weights', 'w']]) {
    const v = found[key]?.value || [];
    v.forEach((x, i) => { const j = members.length - v.length + i; if (j >= 0) members[j] = { ...members[j], [attr]: x }; });
    if (v.length) { fields.members = { src: 'call', quote: found[key].quote, partial: v.length < members.length }; got.push('members'); }
  }
  s.members = members;
  if (s.cityKey) s.origin = resolveOrigin(s); // where the day-1 clock starts
  if (s.cityKey === 'local' || s.origin === 'local') { fields.travel = fields.travel || { src: 'call', quote: 'already here' }; fields.leave = fields.leave || { src: 'call', quote: 'already here' }; }
  if (s.cityKey === 'dehradunAir') fields.travel = fields.travel || { src: 'call', quote: 'flight' };
  return { ...c, state: s, meta: { ...c.meta, fields }, got: [...new Set(got)], issues };
}

export function echo(c, keys) {
  const s = { ...c.state, _stayKnown: !!c.meta.fields.stay }, L = c.lang, hi = L === 'hi', bits = [];
  for (const k of keys) {
    if (k === 'size') bits.push(hi ? `${s.size} लोग` : L === 'hg' ? `${s.size} log` : `${s.size} ${s.size === 1 ? 'person' : 'people'}`);
    if (k === 'start') bits.push(fmtDate(s.start, L));
    if (k === 'days') bits.push(hi ? `${s.days} दिन` : L === 'hg' ? `${s.days} din` : `${s.days} day${s.days === 1 ? '' : 's'}`);
    if (k === 'origin') {
      const o = ORIGINS[s.origin] || ORIGINS.other, nm = s.origin === 'other' ? s.originName || o.short : HI_NAME[s.origin] && hi ? HI_NAME[s.origin] : s.originName || o.short;
      const how = s.origin === 'other' ? { en: ' (I’ll plan for you to reach by midday)', hi: ' (दोपहर तक पहुँचने के हिसाब से प्लान करूँगी)', hg: ' (dopahar tak pahunchne ke hisaab se plan karungi)' }[L]
        : s.travel === 'flight' ? { en: ', flying into Dehradun', hi: ', देहरादून फ्लाइट से', hg: ', Dehradun flight se' }[L] : '';
      if (s.origin === 'local') bits.push({ en: 'already in Rishikesh', hi: 'पहले से ऋषिकेश में', hg: 'already Rishikesh mein' }[L]);
      else bits.push((hi ? `${nm} से` : L === 'hg' ? `${nm} se` : `from ${nm}`) + how);
    }
    if (k === 'stay') { const nm = s._undecided ? { en: 'stay not decided yet', hi: 'ठहरना तय नहीं', hg: 'stay abhi decide nahi' }[L] : stayLabel(s); if (s._undecided) { bits.push(nm); } else bits.push(hi ? `${HI_NAME[s.stay] || nm} में` : L === 'hg' ? `${nm} mein` : `staying in ${nm}`); }
    if (k === 'travel') bits.push({ car: { en: 'by car', hi: 'कार से', hg: 'car se' }, bike: { en: 'by bike', hi: 'बाइक से', hg: 'bike se' }, taxi: { en: 'by taxi', hi: 'टैक्सी से', hg: 'taxi se' }, bus: { en: 'by bus', hi: 'बस से', hg: 'bus se' }, train: { en: 'by train', hi: 'ट्रेन से', hg: 'train se' }, flight: { en: 'by flight', hi: 'फ्लाइट से', hg: 'flight se' } }[s.travel]?.[L] || '');
    if (k === 'interests') bits.push(s.interests.map((x) => (hi ? HI_NAME[x] : INTERESTS.find((i) => i[0] === x)[1].toLowerCase())).join(', '));
    if (k === 'budget' && s.budget) bits.push(`${rupees(s.budget.amount)} ${hi ? 'प्रति व्यक्ति' : 'per person'}`);
    if (k === 'leave') bits.push((resolveOrigin(s) === 'dehradunAir' ? { en: 'landing at', hi: 'लैंडिंग', hg: 'landing' } : ['trainHub', 'busHub', 'reach'].includes(resolveOrigin(s)) ? { en: 'reaching at', hi: 'पहुँचना', hg: 'pahunchna' } : { en: 'leaving at', hi: 'निकलना', hg: 'nikalna' })[L] + ' ' + fmtTime(toMinutes(s.leave)));
    if (k === 'depart') bits.push(fmtTime(toMinutes(s.depart)));
  }
  const out = [];
  if (keys.includes('name') && s.name) out.push(say(L, 'thanks', s.name));
  if (bits.filter(Boolean).length) out.push(say(L, 'got', bits.filter(Boolean).join(', ')));
  // once we know both the place and the way they travel, give one useful tip
  if ((keys.includes('travel') || (keys.includes('origin') && s.travel) || (keys.includes('stay') && s.travel && !c.meta.fields.stay)) && s.cityKey && s.cityKey !== 'local') { const tip = travelTip(s, L); if (tip) out.push(tip); }
  if (keys.includes('stay') && s.stay === 'otherStay') out.push({ en: 'Got it. I’ll look up the real route from there on the map under your plan (distance, drive time, fares, live traffic link).', hi: 'ठीक है। प्लान के नीचे नक्शे से वहाँ से असली रास्ता, दूरी, समय और किराया दिखाऊँगी।', hg: 'Theek hai. Plan ke neeche map se wahan se real route, distance, time aur fare dikhaungi.' }[L]);
  if (keys.includes('stay') && s._undecided) out.push({ en: 'No problem. I’ve planned from Tapovan, which is central; our team can suggest stays too.', hi: 'कोई बात नहीं। तपोवन (बीच में) से प्लान किया है; टीम ठहरने की जगह भी सुझा सकती है।', hg: 'Koi baat nahi. Tapovan (central) se plan kiya hai; team stay bhi suggest kar sakti hai.' }[L]);
  return out.join(' ');
}

export const missingKeys = (c) => c.order.filter((k) => !c.meta.fields[k]);

function readBack(c) {
  const inv = CTX.inv;
  const inventoried = inv ? new Set(Object.keys(inv).map((x) => x.split('|')[0])) : new Set();
  const need = (k, sv) => { const L = lineFor(k, sv); return Math.max(1, L.yes + (k === 'bungee' ? 0 : L.alt)); };
  const sv = { ...c.state, role: 'op', pref: 'own', originShort: (ORIGINS[c.state.origin] || ORIGINS.other).short };
  // A slot is off the table if it isn't on sale that day or hasn't enough seats left
  if (inv) sv.isFull = (k, date, t) => {
    if (!inventoried.has(k)) return false;
    const row = inv[`${k}|${isoDay(date)}|${hhmm(t)}`];
    return !row || row.capacity - row.held < need(k, sv);
  };
  let plan = buildPlan(sv), L = c.lang, swapped = null;
  // If the chosen rafting stretch is sold out, try the other stretches before giving up
  if (plan.unplaced.includes(sv.stretch)) {
    for (const alt of ['raft16', 'raft9', 'raft24'].filter((x) => x !== sv.stretch)) {
      const p2 = buildPlan({ ...sv, stretch: alt });
      if (!p2.unplaced.includes(alt)) { swapped = { from: sv.stretch, to: alt }; sv.stretch = alt; plan = p2; break; }
    }
  }
  const sum = summarize(plan, sv);
  const items = [];
  const days = plan.days.map((d) => {
    const acts = d.timeline.map((e, idx) => [e, idx]).filter(([e]) => e.type === 'act').map(([e, idx]) => {
      const base = L === 'hi' ? HI_ACT[shortName(e.k)] || shortName(e.k) : shortName(e.k);
      // how far it is from where they are, and when to set off
      const dr = d.timeline[idx - 1]?.type === 'drive' ? d.timeline[idx - 1] : null;
      const from = dr ? (dr.from === sv.stay ? stayLabel(sv) : PLACES[dr.from] || stayLabel(sv)) : null;
      const where = PLACES[ACTIVITIES[e.k].s] || ACTIVITIES[e.k].s;
      const nm = dr ? `${base} (meet at ${where}, ${dr.mins} min from ${from}; leave by ${fmtTime(e.start - dr.mins - 10)})` : `${base} (meet at ${where}, close to your stay)`;
      const ln = lineFor(e.k, sv);
      if (inventoried.has(e.k)) items.push({ activity: e.k, day: isoDay(d.date), time: hhmm(e.start), seats: Math.max(1, ln.yes), price: Math.round(ln.amount), meet: where, mins: dr ? dr.mins : 0, from: from || stayLabel(sv) });
      if (e.k === 'bungee' && ln.alt && inventoried.has('swing')) items.push({ activity: 'swing', day: isoDay(d.date), time: hhmm(e.start), seats: ln.alt, price: 0 });
      return `${fmtTime(e.start)} ${nm}`;
    });
    if (!acts.length) return null;
    const dd = d.date.toLocaleDateString(L === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return say(L, 'day', `${d.i + 1} (${dd})`, acts);
  }).filter(Boolean);
  const warn = sum.warnings.some((w) => /giant swing|sit out/.test(w));
  const over = c.state.budget?.amount && sum.perPerson > c.state.budget.amount * 1.1 ? say(L, 'over') : '';
  const lines = [];
  if (days.length) lines.push(say(L, 'plan', days.join(L === 'hi' ? '। ' : '. ')));
  if (days.length && c.state.origin !== 'local') lines.push({ en: `On day 1 you should reach ${sv._undecided ? 'Rishikesh' : stayLabel(sv)} around ${fmtTime(plan.arrival)}.`, hi: `पहले दिन आप ${stayLabel(sv)} लगभग ${fmtTime(plan.arrival)} तक पहुँचेंगे।`, hg: `Pehle din aap ${stayLabel(sv)} lagbhag ${fmtTime(plan.arrival)} tak pahunchoge.` }[L]);
  if (swapped) lines.push(say(L, 'swapped', ACTIVITIES[swapped.from].name.split(', ').pop(), ACTIVITIES[swapped.to].name.split(', ').pop()));
  if (plan.unplaced.length) lines.push(say(L, 'unplaced', plan.unplaced.map((k) => (L === 'hi' ? HI_ACT[shortName(k)] || shortName(k) : shortName(k))).join(', ')));
  if (warn) lines.push(say(L, 'swing'));
  if (days.length) lines.push(say(L, 'price', rupees(sum.total), rupees(Math.round(sum.perPerson)), over));
  else lines.push(say(L, 'nothing'));
  return { lines, plan, sum, items, stretch: sv.stretch };
}

function faqAnswer(text, faqs) {
  if (!/\?|^(can|is|are|do|does|what|how|will|kya|kitna)\b/i.test(text.trim())) return null;
  const words = text.toLowerCase().match(/[a-z]{3,}/g) || [];
  let best = null, score = 0;
  for (const f of faqs) { const t = (f.q + ' ' + f.a).toLowerCase(), n = words.filter((w) => t.includes(w)).length; if (n > score) { score = n; best = f; } }
  return score >= 2 ? best : null;
}

export function askNext(c) {
  const next = missingKeys(c)[0];
  if (next) return { ...c, phase: 'collect', lastKey: next, says: [...c.says, askText(c, next)] };
  const rb = readBack(c);
  if (!rb.items.length && !rb.sum.total) {
    // Nothing fits: ask for another date instead of offering something that isn't there
    const fields = { ...c.meta.fields }; delete fields.start;
    return { ...c, phase: 'collect', lastKey: 'start', meta: { ...c.meta, fields }, says: [...c.says, ...rb.lines.slice(0, -1), say(c.lang, 'nothing') + ' ' + askText(c, 'start')], quote: null };
  }
  return { ...c, state: { ...c.state, stretch: rb.stretch }, phase: 'confirm', lastKey: null, says: [...c.says, ...rb.lines], quote: { total: rb.sum.total, perPerson: rb.sum.perPerson, items: rb.items, text: rb.lines.join(' ') } };
}

const handover = (c, reason) => ({ ...c, phase: 'done', outcome: 'transferred', reason, says: [...c.says, say(c.lang, 'human')] });

// One caller turn in, the agent's reply out
export function respond(call, raw, { faqs = SEED_FAQS } = {}) {
  const text = romanize(raw);
  let c = { ...call, says: [], got: [], lang: detectLang(call, raw) };
  c.meta = { ...c.meta, text: (c.meta.text ? c.meta.text + '\n' : '') + raw };

  if (HUMAN.test(text)) return handover(c, 'Caller asked for a person');
  if (c.phase === 'manage') return { ...c, phase: 'done', outcome: 'ticket', reason: 'Booking change: ' + raw, says: [say(c.lang, 'managed')] };
  if (MANAGE.test(text) && c.phase !== 'confirm') return { ...c, phase: 'manage', says: [say(c.lang, 'manage')] };
  const faq = faqAnswer(text, faqs);
  if (faq) c.says.push(faq.a);

  if (c.phase === 'confirm') {
    if (YES.test(text) && !NO.test(text)) {
      const id = 'TF-' + Math.floor(1000 + Math.random() * 9000);
      return { ...c, phase: 'done', outcome: 'booked', booking: { id, ...c.quote }, says: [...c.says, say(c.lang, 'booked', id)] };
    }
    const m = merge(c, hear(text, null));
    if (m.got.length || m.issues.length) return { ...askNext({ ...m, says: [...c.says, echo(m, m.got), ...issueLines(m, m.issues)].filter(Boolean) }), issues: m.issues };
    if (NO.test(text)) return { ...c, says: [...c.says, say(c.lang, 'change')] };
    if (faq) return { ...c, says: [...c.says, say(c.lang, 'confirmAgain')] };
    c.misses += 1;
    if (c.misses >= 2) return handover(c, 'Agent could not understand the reply');
    return { ...c, says: [...c.says, say(c.lang, 'sorry') + ' ' + say(c.lang, 'yesNo')] };
  }

  const m = merge(c, hear(text, faq ? null : c.lastKey)); // a question isn't an answer
  if (m.issues.length && !m.got.length) { const n = askNext({ ...m, misses: 0, says: [...c.says, ...issueLines(m, m.issues)] }); return { ...n, issues: m.issues }; }
  if (m.got.length) { m.misses = 0; return { ...askNext({ ...m, says: [...c.says, echo(m, m.got.filter((k) => k !== 'members')), ...issueLines(m, m.issues)].filter(Boolean) }), issues: m.issues }; }
  if (c.phase === 'intent') return askNext({ ...c, says: [...c.says, ...(faq ? [] : [say(c.lang, 'start')])] });
  if (faq) return { ...c, says: [...c.says, c.lastKey ? askText(c, c.lastKey) : ''].filter(Boolean) };
  c.misses += 1;
  if (c.misses >= 2) return handover(c, `Agent could not get: ${c.lastKey}`);
  return { ...c, says: [...c.says, `${say(c.lang, 'sorry')} ${c.lastKey ? askText(c, c.lastKey) : say(c.lang, 'start')}`] };
}

// Demo callers. Each answers whatever the agent just asked.
export const PERSONAS = [
  { id: 'rohan', name: 'Rohan', phone: '+91 98100 00010', lang: 'en', open: 'Hi, I want to plan rafting and bungee for my friends in Rishikesh.',
    ans: { name: "It's Rohan.", size: 'We are 5 friends.', start: 'This Friday.', days: '5 days.', origin: 'From Delhi, by car.', stay: 'Staying in Tapovan.', interests: 'Rafting, bungee and the Ganga aarti.', budget: 'Around 4000 each.', members: 'Ages 24, 25, 25, 26 and 27. One of us is 118 kg.', leave: '6 am.', depart: '3 pm.' },
    interject: { after: 'size', text: 'Quick question, can a person of 118 kg do the bungee?' }, confirm: 'Yes, please book it.' },
  { id: 'sunita', name: 'Sunita', phone: '+91 98100 00021', lang: 'hg', open: 'Namaste, family ke saath rafting karni hai.',
    ans: { name: 'Mera naam Sunita hai.', size: '4 log hain.', start: 'Kal aa rahe hain.', days: '2 din.', origin: 'Haridwar se aa rahe hain.', stay: 'Laxman Jhula.', interests: 'Rafting aur aarti.', budget: '2000 per person.', members: 'Ages 42, 45, 14 and 17.', leave: '8 am', depart: '5 pm' },
    confirm: 'Haan, book kar do.' },
  { id: 'kamla', name: 'Kamla', phone: '+91 98100 00055', lang: 'hi', open: 'नमस्ते, हमें राफ्टिंग और आरती करनी है।',
    ans: { name: 'Kamla', size: 'हम छह लोग हैं।', start: 'शनिवार को आएंगे।', days: 'तीन दिन।', origin: 'दिल्ली से।', stay: 'तपोवन में।', budget: 'तीन हज़ार प्रति व्यक्ति।' },
    confirm: 'हाँ, कर दीजिए।' },
  { id: 'arjun', name: 'Arjun', phone: '+91 98100 00033', lang: 'en', open: 'Hi, I need to reschedule my rafting booking.',
    ans: { manage: 'Booking TF-4821, it was for Sunday. Can we move it to Monday?' } },
  { id: 'meera', name: 'Meera', phone: '+91 98100 00044', lang: 'en', open: 'Hello, is this a real person? I want to talk to someone from your team.', ans: {} },
];

export function personaReply(p, call, used) {
  if (call.phase === 'manage') return p.ans.manage || 'Booking for Sunday.';
  if (call.phase === 'confirm') return p.confirm || 'Yes.';
  if (p.interject && call.lastKey && used.has(p.interject.after) && !used.has('_interject')) { used.add('_interject'); return p.interject.text; }
  const k = call.lastKey; used.add(k);
  return p.ans[k] || (p.lang === 'en' ? "I'm not sure." : 'Pata nahi.');
}
