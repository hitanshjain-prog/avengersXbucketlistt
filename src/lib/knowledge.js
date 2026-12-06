// The small-details knowledge base. Two layers:
//  1. the operator's own facility facts below (sample operator data, same for every customer)
//  2. answers the operator's team verified from earlier customers' questions (Supabase `kb`)
// If neither knows, the question becomes a "knowledge gap" ticket; the team answers once and
// every future customer gets that verified answer.
import { DESTINATIONS, PLACE_ACTS } from '../data/places.js';
import { rpc } from './db.js';

const near = {
  rishikesh: 'cafés in Tapovan and Laxman Jhula open from 7 am', mussoorie: 'cafés around Library Chowk and Mall Road open from 8 am',
  manali: 'dhabas at Solang Nala open from 8 am', jaipur: 'chai and kachori stalls on MI Road open from 6 am', goa: 'beach shacks at Baga open from 8 am',
  jimcorbett: 'dhabas on the Ramnagar–Marchula road open from 7 am', tehri: 'snack stalls at the Koti Colony jetty open from 9 am',
  mountabu: 'cafés around Nakki Lake open from 8 am', ranthambore: 'tea stalls near the safari booking office open from 5:30 am', jawai: 'meals at the Bera camps and village chai stalls',
};
// [what people ask, answer]. {op} = operator, {near} = food nearby
export const FACTS = [
  [/\b(locker|lockers|keep (my|our) (phone|bag|stuff|belongings|things)|belongings|valuables|bag rakh|saman)\b/i, 'Yes: free lockers at the meeting point for phones, wallets and bags. For water activities we also give dry bags.'],
  [/\b(washroom|toilet|restroom|bathroom|changing (room|area)|change clothes|kapde badal)\w*/i, 'Yes: clean washrooms and a changing room at the meeting point. Bring a towel and a spare set of clothes for water activities.'],
  [/\b(parents|family|friends|spectator|spectators|watch(ing)?|dekh sakte|non.?participant)\b.*\b(watch|come|see|wait|join|dekh)\w*|\b(can|will) (my )?(parents|family|friends) (watch|come|see)/i, 'Yes, family and friends can come along and watch from the viewing area for free. They can’t ride along on river or flying activities.'],
  [/\b(spectacles|specs|glasses|chashma|contact lens\w*|lenses)\b/i, 'Glasses are fine with a sports strap (we have them at the counter, free). Contact lenses are fine. Sunglasses are at your own risk on water.'],
  [/\b(gopro|own camera|my camera|my phone (in|on|during)|take (photos|pictures|videos)|photo|video (cost|price|charge))\w*/i, 'Your own GoPro is allowed with our chest or head mount (free at the counter). Phones aren’t allowed during water or jump activities. Video packages are shown with each activity’s price.'],
  [/\b(parking|park (my|our|the) (car|bike)|gaadi kahan)\w*/i, 'Free parking near the meeting point. It fills up on weekends, so come 20 minutes early.'],
  [/\b(breakfast|lunch|food|eat|khana|nashta|restaurant|cafe|café)\b/i, 'There are {near}. Eat light 1–2 hours before adventure activities; water is free at the meeting point.'],
  [/\b(pay|payment|upi|card|cash|advance|gpay|paytm)\b/i, 'No payment in this chat. Once your seats are held, {op}’s team confirms and sends a UPI or card payment link. Each person can pay their own share.'],
  [/\b(public transport|bus|auto|rickshaw|taxi|cab|uber|ola|how (do|can) (i|we) (reach|get))\b/i, 'Shared autos and local taxis go to every meeting point. Tell me your hotel name and I’ll work out the drive time and when to leave.'],
  [/\b(network|signal|internet|wifi|atm|cash point)\b/i, 'Mobile network works at the meeting points; it can drop at river and hill spots. There’s an ATM within 2 km, but carry some cash.'],
  [/\b(wait|waiting|queue|line|how long (before|until)|delay)\b/i, 'Reach 20 minutes before your slot to check in. After check-in the usual wait is 15–30 minutes; the guide calls your group by name.'],
  [/\b(rain|raining|weather|baarish|cancel(led)? (due|because)|storm)\b/i, 'If {op} cancels for weather or river/wind conditions, you can move to another slot for free or get a full refund for that activity. I also check the live forecast for your slot when I make your plan.'],
  [/\b(extra|hidden|additional|other) (charges?|cost|costs|fees?|paisa)\b|\bany (charges|extra)\b|\bgst\b|\btax(es)?\b/i, 'No hidden charges. The price includes the guide, safety gear and a briefing; taxes are included. Not included: food, getting to the meeting point, and the optional video (priced separately). The receipt with your plan lists every rupee.'],
  [/\b(group discount|discount|offer|coupon|cheaper|kam kar|best price)\b/i, 'Prices are the same for everyone, with no hidden extras. Groups of 10+ can ask our team for a group quote.'],
  [/\b(certified|certificate|license|licensed|trained|instructor|guide experience)\w*/i, 'All guides and instructors are trained and certified for their activity, and briefings happen before every session. Ask the team if you want to see the certificates.'],
  [/\b(age|kids?|child|children|baccha|minimum age|how old)\b/i, 'Each activity has its own age and weight limits; I show them with your plan. For anything outside the limits, ask and our team will reply.'],
];

const STOP = new Set('a an the is are am i we you my our your me us to of in on at for and or do does can could will would there it this that be with any what how where when which who kya hai hain ka ki ke ko se me mein par aur'.split(' '));
const words = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));

export const isQuestion = (t) => /\?|^\s*(what|how|is|are|do|does|can|could|will|where|when|which|who|why|kya|kaise|kahan|kab|kitna|kitne|any)\b/i.test(t);

let kbCache = {};
export const kbFor = (place) => kbCache[place] || [];
export async function loadKB(place) {
  try { kbCache[place] = await rpc('tf_kb', { p_place: place }); } catch { kbCache[place] = kbCache[place] || []; }
  return kbCache[place];
}

// Answer a small-detail question, or null
export function answerFromKnowledge(text, place) {
  const d = DESTINATIONS[place];
  if (!isQuestion(text)) return null;
  // verified answers from the operator's team first (activity names alone don't count as a match)
  const actWords = new Set(Object.values(PLACE_ACTS).flatMap((a) => words(a.name)).concat(['rafting', 'bungee', 'swing', 'kayak', 'camp', 'yoga', 'trek']));
  const q = words(text).filter((w) => !actWords.has(w));
  if (q.length) {
    let best = null, score = 0;
    for (const k of kbCache[place] || []) {
      const kw = new Set(words(k.question).filter((w) => !actWords.has(w))); const hit = q.filter((w) => kw.has(w)).length;
      const s = hit / Math.max(2, Math.min(q.length, kw.size));
      if (hit >= 2 && s > score) { best = k; score = s; }
    }
    if (best && score >= 0.5) return { text: `${best.answer} (verified by ${d.operator.name})`, source: 'kb' };
  }
  const f = FACTS.find(([re]) => re.test(text));
  if (f) return { text: f[1].replace('{op}', d.operator.name).replace('{near}', near[place] || 'cafés near the meeting point'), source: 'facts' };
  return null;
}

// After the assistant's turn: was this a question it couldn't answer?
export function isKnowledgeGap(text, prev, r) {
  if (!isQuestion(text) || (r.tickets || []).length) return false;
  const n = r.call, said = (n.says || []).join(' ');
  if (/not sure what you mean|didn.t get that|samajh nahi|didn’t catch|didn't catch/i.test(said)) return true;
  const nothingNew = !(r.promises || []).length && n.phase === prev.phase && n.lastKey === prev.lastKey && JSON.stringify(n.state) === JSON.stringify(prev.state);
  return nothingNew && words(text).length >= 2;
}

export const gapReply = (place, L) => {
  const op = DESTINATIONS[place].operator.name;
  return L === 'hi' ? `इसका पक्का जवाब अभी मेरे पास नहीं है, इसलिए मैं अंदाज़ा नहीं लगाऊँगी। मैंने ${op} की टीम से पूछ लिया है; वे यहीं जवाब देंगे, और आगे से मुझे भी याद रहेगा।`
    : L === 'hg' ? `Iska pakka answer abhi mere paas nahi hai, isliye guess nahi karungi. Maine ${op} ki team se pooch liya hai; wo yahin reply karenge, aur aage se mujhe bhi yaad rahega.`
    : `I don’t have a verified answer to that yet, so I won’t guess. I’ve asked ${op}’s team; they’ll reply right here, and I’ll remember the answer for next time.`;
};

// Questions people often forget to ask, shown as chips at the right moment
export const smartQuestions = (c) => {
  if (!c) return [];
  if (c.phase === 'confirm') return ['What if it rains?', 'Any extra charges?', 'Is there a locker?'];
  if (c.phase === 'done' && c.outcome === 'booked') return ['Can my family watch?', 'Where can we eat nearby?', 'Is there parking?'];
  return [];
};
