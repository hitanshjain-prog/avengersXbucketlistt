import { OPTIONS, STAYS } from '../data/catalog.js';
import { activity, allIn, bookedKeys, fmtTime, rupees, shortName } from './planner.js';
import { tx } from './i18n.js';

const TEXT = {
  en: { hi: (nm, n, stay) => `Namaste${nm ? ' ' + nm : ''}! Here is a plan for your group of ${n}, based on where you're staying (${stay}) and your travel times:\n`, day: (i) => `Day ${i}`, with: ' with ', per: '/person', fr: 'free', free: '• Free day to relax', cmp: 'Want to compare? Other options for the same activities:', incl: ' (video incl.)', tot: (t, p) => `Total ${t} for the group (about ${p} per person). Timings include drive time from your stay.`, sw: "Note: bungee has a 110 kg limit, so we've put anyone above that on the giant swing in the same trip.", link: 'Want to change anything? Open your plan, swap options and send it back:', end: "Reply YES and we'll hold these slots for you." },
  hi: { hi: (nm, n, stay) => `नमस्ते${nm ? ' ' + nm : ''}! आपके ${n} लोगों के ग्रुप के लिए प्लान, आपके ठहरने की जगह (${tx(stay)}) और सफ़र के समय के हिसाब से:\n`, day: (i) => `दिन ${i}`, with: ' — ', per: '/व्यक्ति', fr: 'मुफ़्त', free: '• आराम का दिन', cmp: 'तुलना करना चाहें? इन्हीं गतिविधियों के दूसरे विकल्प:', incl: ' (वीडियो शामिल)', tot: (t, p) => `ग्रुप का कुल ${t} (लगभग ${p} प्रति व्यक्ति)। समय में आपके ठहरने की जगह से ड्राइव का समय शामिल है।`, sw: 'ध्यान दें: बंजी की वज़न सीमा 110 kg है, इसलिए इससे ज़्यादा वज़न वाले सदस्य उसी ट्रिप में जायंट स्विंग करेंगे।', link: 'कुछ बदलना है? अपना प्लान खोलें, विकल्प बदलें और वापस भेजें:', end: 'YES लिखकर भेजें, हम आपके स्लॉट होल्ड कर लेंगे।' },
  hing: { hi: (nm, n, stay) => `Namaste${nm ? ' ' + nm : ''}! Aapke ${n} logon ke group ke liye plan, aapke stay (${stay}) aur travel time ke hisaab se:\n`, day: (i) => `Day ${i}`, with: ' with ', per: '/person', fr: 'free', free: '• Aaram ka din', cmp: 'Compare karna hai? Same activities ke aur options:', incl: ' (video included)', tot: (t, p) => `Group total ${t} (lagbhag ${p} per person). Timings mein aapke stay se drive time shamil hai.`, sw: 'Note: bungee ki weight limit 110 kg hai, isliye jo usse zyada hain unhe same trip mein giant swing par rakha hai.', link: 'Kuch change karna hai? Apna plan kholein, options badlein aur wapas bhejein:', end: 'YES reply karein, hum aapke slots hold kar lenge.' },
};

export function buildReply({ plan, state, sum, lang, showOptions, link }) {
  const L = TEXT[lang] || TEXT.en, hiLang = lang === 'hi', loc = hiLang ? 'hi-IN' : 'en-IN';
  const n = state.members.length, nm = state.name.trim();
  const T = (s) => (hiLang ? tx(s) : s);
  let txt = L.hi(nm, n, STAYS[state.stay]);
  for (const x of plan.days) {
    txt += `\n${L.day(x.i + 1)} (${x.date.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })})\n`;
    const ev = x.timeline.filter((e) => e.type === 'act');
    txt += ev.length ? ev.map((e) => { const a = activity(e.k, state), price = allIn(a, state.wantVid); return `• ${fmtTime(e.start)} ${T(a.name)}${OPTIONS[e.k] ? L.with + T(a.pn) : ''} (${price ? rupees(price) + L.per : L.fr})`; }).join('\n') : L.free;
    txt += '\n';
  }
  if (showOptions) {
    const ks = bookedKeys(plan).filter((k) => OPTIONS[k]?.length > 1);
    if (ks.length) txt += `\n${L.cmp}\n` + ks.map((k) => `• ${T(shortName(k))}: ` + OPTIONS[k].map((o) => `${T(o.pn)} ${rupees(allIn(o, state.wantVid))}${o.vid === 0 ? L.incl : ''}`).join(' | ')).join('\n') + '\n';
  }
  txt += `\n${L.tot(rupees(sum.total), rupees(sum.perPerson))}`;
  if (sum.warnings.some((w) => /swing/.test(w))) txt += `\n${L.sw}`;
  if (link) txt += `\n\n${L.link}\n${link}`;
  return txt + `\n\n${L.end}`;
}
