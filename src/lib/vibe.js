// "Desi mode": a GenZ meme line on top of the assistant's reply, for travellers aged 20–30.
// Lines riff on well-known Indian meme catchphrases (Instagram / X / YouTube reels). They only
// decorate a reply; the facts (prices, seats, holds) always come from the assistant underneath.
// Never used when the message went to a person for safety, health, refund, complaint or "talk to someone".

const LINES = {
  hello: ['Kya scene hai! 😎 Trip ka plan banate hain.', 'Swagat nahi karoge hamara? 😄 Chalo, trip plan karte hain.', 'Bhai, bucket list khol, aaj kuch tick karte hain ✅'],
  size: ['Kitne aadmi the? 😄 (Group size batao)', 'Squad mein kitne log? Count karo, sabko le chalo 🫂'],
  date: ['Kab aa rahe ho? Calendar khol, bhai 🗓️'],
  quote: ['Picture abhi baaki hai, mere dost 🎬 Bas YES bolo.', 'Plan ready hai, vibe bhi ready hai 🔥', 'Itna sasta? Paisa vasool guaranteed 💸'],
  booked: ['Mogambo khush hua! 🥳 Seats locked.', 'Waah Shampy waah! 🔥 Booking ho gayi.', 'How’s the josh? High sir! 🙌 Seats held.'],
  full: ['Moye moye 😢 woh slot gaya.', 'Ye dukh kaahe khatam nahi hota 😩 Slot full hai.'],
  confused: ['Tune bola? 🤨 Thoda clearly likho na.', '6–7? 🤔 Samjha nahi, bhai.'],
  changed: ['Malik, thoda sa change ho gaya? No tension 😄', 'Plan badla? Koi na, chill guy mode on 😌'],
  onway: ['Chin tapak dam dam… and you’re almost there 🪄', 'Gaadi nikal gayi, ab rukna nahi hai 🚗💨'],
  reached: ['Aa gaye! How’s the josh? 🙌', 'Entry maari hai full swag mein 😎'],
  rated: ['Waah Shampy waah! 🔥 Thanks for the stars.', 'Bas yahi sunna tha 🥹 Phir aana!'],
  price: ['Paisa hi paisa hoga… ya kharcha hi kharcha? Dekh lo 👇', 'Rate card ekdum transparent 😌'],
  nothere: ['Aha tamatar… galat jagah aa gaye 🍅 But we got you:'],
};
const SERIOUS = new Set(['safety', 'health', 'refund', 'complaint', 'person']);
const pick = (k) => { const L = LINES[k]; return L ? L[Math.floor(Math.random() * L.length)] : null; };

// prev/next: the assistant's state before and after this message; r: the agent's result
export function vibeFor(prev, r, text) {
  if (!r) return null;
  if ((r.tickets || []).some((t) => SERIOUS.has(t.reason)) || r.status === 'human') return null;
  const n = r.call, said = (n.says || []).join(' ');
  if (/^\s*[1-3]\s*$/.test(text) || (r.tickets || []).some((t) => /Rated [1-3]\//.test(t.question))) return null;
  if (/released your old hold|purana hold hata/i.test(said)) return pick('changed');
  if (r.status === 'booked' && prev?.phase !== 'done') return pick('booked');
  if (/filled up|full|no seats|nothing fits|seat nahi|bhar gaya/i.test(said)) return pick('full');
  if (/doesn.t run that|don.t offer|nahi karwate/i.test(said)) return pick('nothere');
  if (/not sure what you mean|didn.t get that|samajh nahi/i.test(said)) return pick('confused');
  const j = n.journey, pj = prev?.journey;
  if (j && pj && j.stage !== pj.stage) {
    if (j.stage === 'on the way') return pick('onway');
    if (j.stage === 'reached') return pick('reached');
    if ((j.ratings || []).length > (pj.ratings || []).length && j.ratings.at(-1) >= 4) return pick('rated');
  }
  if (n.phase === 'confirm' && prev?.phase !== 'confirm') return pick('quote');
  if ((r.promises || []).some((p) => p.kind === 'price') && /price|kitna|how much|cost|rate/i.test(text)) return pick('price');
  if (n.lastKey === 'size' && prev?.lastKey !== 'size' && !(r.tickets || []).length) return pick('size');
  return null;
}
export const helloVibe = () => pick('hello');
