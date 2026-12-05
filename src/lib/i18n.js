import { createContext, useContext } from 'react';

const HI = {
  'Operator console': 'ऑपरेटर कंसोल', 'Plan builder': 'प्लान बिल्डर', Tickets: 'टिकट', 'group total': 'ग्रुप का कुल', 'per person': 'प्रति व्यक्ति',
  'your slots': 'आपके स्लॉट', 'partner commission': 'पार्टनर कमीशन', driving: 'ड्राइविंग',
  'Incoming enquiry': 'आई हुई पूछताछ', 'Paste the WhatsApp message and read it. Check the fields before building.': 'WhatsApp संदेश पेस्ट करें और पढ़ें। प्लान से पहले खाने जाँच लें।',
  'WhatsApp message': 'WhatsApp संदेश', 'Read message': 'संदेश पढ़ें', 'Customer name': 'ग्राहक का नाम', 'Group size': 'ग्रुप साइज़', 'Arrival date': 'पहुँचने की तारीख', Days: 'दिन',
  'Starting from': 'कहाँ से आ रहे हैं', 'Leaves origin at': 'निकलने का समय', 'Staying in': 'कहाँ ठहरे हैं', 'Leaves Rishikesh at': 'ऋषिकेश से निकलने का समय', 'Rafting stretch': 'राफ्टिंग स्ट्रेच',
  'Wants to do': 'क्या करना चाहते हैं', 'Group members': 'ग्रुप के सदस्य', age: 'उम्र', 'weight kg': 'वज़न kg',
  Rafting: 'राफ्टिंग', Bungee: 'बंजी', 'Giant swing': 'जायंट स्विंग', Kayaking: 'कयाकिंग', 'Sunrise trip': 'सूर्योदय ट्रिप', 'Waterfall hike': 'झरना ट्रेक', Yoga: 'योग',
  'Ganga Aarti': 'गंगा आरती', 'Camp night': 'कैंप नाइट', 'Sights & cafés': 'घूमना और कैफ़े',
  'Delhi, by road': 'दिल्ली, सड़क से', 'Dehradun airport (flight landed)': 'देहरादून एयरपोर्ट (फ्लाइट से)', 'Dehradun, by road': 'देहरादून, सड़क से', 'Haridwar station': 'हरिद्वार स्टेशन',
  'Chandigarh, by road': 'चंडीगढ़, सड़क से', 'Already in Rishikesh': 'पहले से ऋषिकेश में', Delhi: 'दिल्ली', Dehradun: 'देहरादून', Chandigarh: 'चंडीगढ़', Haridwar: 'हरिद्वार', Rishikesh: 'ऋषिकेश',
  Tapovan: 'तपोवन', 'Laxman Jhula': 'लक्ष्मण झूला', 'Ram Jhula': 'राम झूला', 'Shivpuri riverside camp': 'शिवपुरी रिवरसाइड कैंप', Shivpuri: 'शिवपुरी', Brahmpuri: 'ब्रह्मपुरी',
  'Mohan Chatti': 'मोहन चट्टी', Kunjapuri: 'कुंजापुरी', 'Neer Garh': 'नीर गढ़', 'Beatles Ashram': 'बीटल्स आश्रम', 'Parmarth Ghat, Ram Jhula': 'परमार्थ घाट, राम झूला', 'Marine Drive': 'मरीन ड्राइव',
  'NIM Beach, 16 km': 'NIM बीच, 16 km', 'NIM Beach, 9 km': 'NIM बीच, 9 km', 'NIM Beach, 24 km': 'NIM बीच, 24 km', '83 m, Mohan Chatti': '83 m, मोहन चट्टी',
  'River rafting': 'रिवर राफ्टिंग', 'Bungee jump': 'बंजी जंप', 'Kayaking intro session': 'कयाकिंग इंट्रो सेशन', 'Kunjapuri temple sunrise': 'कुंजापुरी मंदिर सूर्योदय',
  'Morning yoga by the Ganga': 'गंगा किनारे सुबह का योग', 'Neer Garh waterfall hike': 'नीर गढ़ झरना ट्रेक', 'Laxman Jhula walk & cafés': 'लक्ष्मण झूला सैर और कैफ़े', 'Riverside camp dinner & bonfire': 'नदी किनारे कैंप डिनर और अलाव',
  'Jeep from Tapovan': 'तपोवन से जीप', 'cliff jump & body surfing': 'क्लिफ़ जंप और बॉडी सर्फ़िंग', 'GoPro video included': 'GoPro वीडियो शामिल', 'snacks at beach': 'बीच पर नाश्ता',
  'Video included': 'वीडियो शामिल', 'video included': 'वीडियो शामिल', 'lunch on beach': 'बीच पर लंच', 'Pickup from Tapovan': 'तपोवन से पिकअप', certificate: 'सर्टिफ़िकेट', 'Reach Shivpuri yourself': 'शिवपुरी खुद पहुँचें',
  'Instructor 1:3, all gear': 'इंस्ट्रक्टर 1:3, पूरा गियर', 'Instructor 1:5, all gear': 'इंस्ट्रक्टर 1:5, पूरा गियर', 'Shared taxi, self-guided': 'शेयर्ड टैक्सी, बिना गाइड', 'Guide + chai at the top': 'गाइड + ऊपर चाय',
  'Mat provided': 'मैट मिलेगी', 'Bring your own mat': 'अपनी मैट लाएँ', 'Guide included': 'गाइड शामिल', 'No guide, pay entry at gate': 'गाइड नहीं, गेट पर एंट्री', 'Dinner, bonfire, music': 'डिनर, अलाव, संगीत',
  'Dinner, bonfire': 'डिनर, अलाव', 'Entry ticket at gate': 'गेट पर एंट्री टिकट', 'Arrive early for a spot on the steps': 'सीढ़ियों पर जगह के लिए जल्दी पहुँचें', 'Your company': 'आपकी कंपनी', 'Self-guided': 'बिना गाइड',
  'Pick for every activity': 'हर गतिविधि के लिए', 'Your own slots first': 'पहले अपने स्लॉट', 'Cheapest option': 'सबसे सस्ता विकल्प', 'Photos/video (all-in prices)': 'फ़ोटो/वीडियो (पूरी कीमत)',
  'Add photos/video of our activities': 'हमारी गतिविधियों की फ़ोटो/वीडियो जोड़ें', 'Restore removed': 'हटाए गए वापस लाएँ', 'Check before sending': 'भेजने से पहले जाँचें', 'Good to know': 'ध्यान दें',
  'River closed': 'नदी बंद', 'Free day, nothing booked.': 'खाली दिन, कुछ बुक नहीं।', 'No booking needed': 'बुकिंग की ज़रूरत नहीं', 'Your slot': 'आपका स्लॉट', 'Your operator': 'आपका ऑपरेटर', Partner: 'पार्टनर',
  Free: 'मुफ़्त', 'Lunch break': 'लंच ब्रेक', free: 'खाली', Remove: 'हटाएँ', Skip: 'छोड़ें',
  'Reply to customer': 'ग्राहक को जवाब', 'Reply language': 'जवाब की भाषा', 'Show other options': 'दूसरे विकल्प दिखाएँ', 'Approve & copy': 'मंज़ूर करें और कॉपी करें', Copied: 'कॉपी हो गया',
  'Create customer link': 'ग्राहक लिंक बनाएँ', 'Preview as customer': 'ग्राहक की नज़र से देखें', 'Nothing is sent from here. Copy it into WhatsApp.': 'यहाँ से कुछ नहीं भेजा जाता। WhatsApp में कॉपी करें।',
  'The customer gets their own page: they can swap options, skip activities and send it back. Their answer arrives in Tickets.': 'ग्राहक को अपना पेज मिलता है: वे विकल्प बदल सकते हैं, गतिविधियाँ छोड़ सकते हैं और वापस भेज सकते हैं। जवाब टिकट में आता है।',
  Pick: 'चुनें', Operator: 'ऑपरेटर', 'Per person': 'प्रति व्यक्ति', Group: 'ग्रुप', Times: 'समय', Includes: 'शामिल', Yours: 'आपका', Cheapest: 'सबसे सस्ता', 'no video': 'वीडियो नहीं',
  'Your Rishikesh plan': 'आपका ऋषिकेश प्लान', 'Swap any activity for another option, skip what you don’t want, then send it back. Prices update as you go.': 'किसी भी गतिविधि का दूसरा विकल्प चुनें, जो नहीं चाहिए उसे छोड़ें, फिर वापस भेजें। कीमतें साथ-साथ बदलती हैं।',
  'Happy with your plan?': 'प्लान पसंद आया?', 'Your changes': 'आपके बदलाव', 'No changes yet.': 'अभी कोई बदलाव नहीं।', 'Anything else? (optional)': 'और कुछ? (वैकल्पिक)',
  'Looks good, hold my slots': 'सही है, मेरे स्लॉट होल्ड करें', 'Send my changes': 'मेरे बदलाव भेजें', 'Back to operator view': 'ऑपरेटर व्यू पर लौटें',
  'Sent! Your operator will confirm availability and share a payment link.': 'भेज दिया! आपका ऑपरेटर उपलब्धता पक्की करके पेमेंट लिंक भेजेगा।',
  'Changes sent! Your operator will check availability and reply on WhatsApp.': 'बदलाव भेज दिए! आपका ऑपरेटर उपलब्धता देखकर WhatsApp पर जवाब देगा।',
  'open tickets': 'खुले टिकट', 'past reply time': 'जवाब का समय निकल गया', 'missed calls to return': 'वापस करने वाली मिस्ड कॉल', 'resolved today': 'आज हल हुए',
  Open: 'खुले', Overdue: 'देर हो चुकी', 'Plan responses': 'प्लान जवाब', 'Missed calls': 'मिस्ड कॉल', WhatsApp: 'WhatsApp', Chat: 'चैट', Email: 'ईमेल', Resolved: 'हल हुआ', All: 'सभी',
  'Plan response': 'प्लान जवाब', 'Missed call': 'मिस्ड कॉल', 'Website chat': 'वेबसाइट चैट', New: 'नया', 'In progress': 'काम जारी', 'Waiting on customer': 'ग्राहक का इंतज़ार',
  Unassigned: 'किसी को नहीं सौंपा', 'Front desk': 'फ्रंट डेस्क', 'Bookings team': 'बुकिंग टीम', 'Rafting desk': 'राफ्टिंग डेस्क', Me: 'मैं',
  Calls: 'कॉल', 'AI call agent': 'AI कॉल एजेंट', 'answers 24×7 in English and Hindi': 'अंग्रेज़ी और हिंदी में 24×7 जवाब', On: 'चालू', 'Simulate incoming call': 'आने वाली कॉल आज़माएँ', 'Be the caller': 'खुद कॉल करें',
  'calls today': 'आज की कॉल', 'handled without staff': 'बिना स्टाफ़ के निपटीं', 'booked on the call': 'कॉल पर बुक', 'booked value': 'बुकिंग की रकम', 'passed to staff': 'स्टाफ़ को दी गईं', 'staff time saved': 'स्टाफ़ का समय बचा',
  'Lead form': 'लीड फ़ॉर्म', 'Recent calls': 'हाल की कॉल', 'AI agent': 'AI एजेंट', Caller: 'कॉलर', 'End call': 'कॉल काटें', 'Asking…': 'पूछ रहे हैं…', Booked: 'बुक हुआ', 'To staff': 'स्टाफ़ को', Ticket: 'टिकट',
  'Open in plan builder': 'प्लान बिल्डर में खोलें', 'No call right now': 'अभी कोई कॉल नहीं', 'From call': 'कॉल से', 'Partly from call': 'कुछ कॉल से', 'Filled by the AI call agent': 'AI कॉल एजेंट ने भरा', 'Booked on the call': 'कॉल पर बुक हुआ',
  'New enquiry': 'नई पूछताछ', When: 'कब', Where: 'कहाँ', Who: 'कौन', What: 'क्या', Extras: 'और जानकारी', Review: 'जाँचें', Next: 'आगे', Back: 'पीछे',
  'From message': 'संदेश से', 'Partly from message': 'कुछ संदेश से', 'From profile': 'प्रोफ़ाइल से', Edited: 'बदला गया', 'Not in message · ask': 'संदेश में नहीं · पूछें', Default: 'डिफ़ॉल्ट',
  'Customer asked': 'ग्राहक ने पूछा', 'Pasted message': 'पेस्ट किया संदेश', 'Updates as they message': 'उनके संदेश से अपने-आप भरता है', Hide: 'छिपाएँ', Show: 'दिखाएँ',
  'Paste a message from a call or another app': 'कॉल या किसी और ऐप का संदेश पेस्ट करें', 'Fill the form': 'फ़ॉर्म भरें', Cancel: 'रद्द करें',
  'Questions in this form': 'इस फ़ॉर्म के सवाल', Question: 'सवाल', 'Ask if missing': 'न हो तो पूछें', 'Reset to default': 'डिफ़ॉल्ट पर लौटाएँ', Add: 'जोड़ें',
  'Ages and weights': 'उम्र और वज़न', 'Budget per person': 'प्रति व्यक्ति बजट', 'Pickup / drop': 'पिकअप / ड्रॉप', 'Food preference': 'खाने की पसंद', 'Special needs': 'खास ज़रूरतें',
  'The plan uses defaults until they reply. Their answer fills the form.': 'जवाब आने तक प्लान डिफ़ॉल्ट से बनता है। उनका जवाब फ़ॉर्म भर देगा।',
  'Ask on WhatsApp': 'WhatsApp पर पूछें', 'Ask on Instagram': 'Instagram पर पूछें', 'Copy questions': 'सवाल कॉपी करें', 'The plan on the right updates as you edit.': 'बदलाव करते ही दाईं ओर प्लान बदलता है।',
  Check: 'जाँचें', Edit: 'बदलें', 'Read from chat': 'चैट से पढ़ा', 'Open lead form': 'लीड फ़ॉर्म खोलें', 'Ready to plan': 'प्लान के लिए तैयार', 'No trip details yet': 'अभी ट्रिप की जानकारी नहीं',
  'Form updated from new message': 'नए संदेश से फ़ॉर्म भर गया', 'Questions sent on WhatsApp': 'सवाल WhatsApp पर भेजे', 'Questions sent on Instagram': 'सवाल Instagram पर भेजे', 'Questions copied': 'सवाल कॉपी हुए',
  'Simulate incoming': 'इनकमिंग सिमुलेट करें', 'New ticket': 'नया टिकट', 'Came in as': 'कैसे आया', Phone: 'फ़ोन', 'What do they need?': 'उन्हें क्या चाहिए?', 'Create ticket': 'टिकट बनाएँ', Cancel: 'रद्द करें',
  Status: 'स्थिति', 'Assigned to': 'किसे सौंपा', 'Call back': 'वापस कॉल करें', 'Open WhatsApp': 'WhatsApp खोलें', 'Draft reply': 'जवाब ड्राफ़्ट करें', 'Build a plan from this': 'इससे प्लान बनाएँ',
  "Open customer's version": 'ग्राहक का वर्ज़न खोलें', 'Mark resolved': 'हल हुआ मार्क करें', 'Reply draft': 'जवाब का ड्राफ़्ट', Notes: 'नोट्स', 'No notes yet.': 'अभी कोई नोट नहीं।', Add: 'जोड़ें',
  'Pick a ticket to see it here.': 'यहाँ देखने के लिए कोई टिकट चुनें।', 'All clear. Every call and message has been handled.': 'सब साफ़। हर कॉल और संदेश संभाल लिया गया है।',
  'Ask TripFlow': 'TripFlow से पूछें', 'Customer assistant': 'ग्राहक सहायक', 'Answers from your FAQs and this plan.': 'आपके FAQ और इस प्लान से जवाब।', FAQs: 'FAQ', Ask: 'पूछें',
  'Copy for WhatsApp': 'WhatsApp के लिए कॉपी करें', 'Not in your FAQs: ticket raised': 'आपके FAQ में नहीं: टिकट बना', 'Add FAQ': 'FAQ जोड़ें', Question: 'सवाल', Answer: 'जवाब', Save: 'सेव करें', Delete: 'हटाएँ',
  'Unanswered questions': 'बिना जवाब वाले सवाल', 'Answer & add': 'जवाब दें और जोड़ें', Dismiss: 'हटाएँ', 'Good question! Let me confirm with the team and get back to you shortly.': 'अच्छा सवाल! मैं टीम से पक्का करके जल्दी बताता हूँ।',
  'Group arrives late on Day 1, so nothing is planned that day.': 'ग्रुप पहले दिन देर से पहुँचता है, इसलिए उस दिन कुछ प्लान नहीं है।',
  Inbox: 'इनबॉक्स', 'Demo mode · simulated messages': 'डेमो मोड · सिम्युलेटेड संदेश', 'Connected via TripFlow bridge': 'TripFlow ब्रिज से जुड़ा',
  'Simulate WhatsApp message': 'WhatsApp संदेश सिमुलेट करें', 'Simulate Instagram DM': 'Instagram DM सिमुलेट करें', 'Needs reply': 'जवाब बाकी', Instagram: 'Instagram', 'Instagram DM': 'Instagram DM',
  'Pick a conversation.': 'कोई बातचीत चुनें।', 'Raise ticket': 'टिकट बनाएँ', 'Ticket raised': 'टिकट बन गया', 'Insert current plan': 'मौजूदा प्लान डालें', Send: 'भेजें', Failed: 'नहीं गया',
  'Reply window closed: WhatsApp needs an approved template message now.': 'जवाब का समय खत्म: अब WhatsApp पर मंज़ूर टेम्पलेट संदेश ही भेजा जा सकता है।',
  'Reply window closed: Instagram only allows a human-agent tagged reply now.': 'जवाब का समय खत्म: अब Instagram पर सिर्फ़ ह्यूमन-एजेंट टैग वाला जवाब जा सकता है।',
  'Demo: nothing leaves this browser. To go live, run the TripFlow bridge with your Meta tokens (see README).': 'डेमो: इस ब्राउज़र से कुछ बाहर नहीं जाता। लाइव करने के लिए Meta टोकन के साथ TripFlow ब्रिज चलाएँ (README देखें)।',
  'Added photos/video': 'फ़ोटो/वीडियो जोड़ा', 'Removed photos/video': 'फ़ोटो/वीडियो हटाया', 'Sample data · prototype': 'सैंपल डेटा · प्रोटोटाइप',
};
const MIN = (s) => s.replace(/(\d+) min\b/g, '$1 मिनट').replace(/(\d+) h\b/g, '$1 घंटे');
const RX = [
  [/^(\d+) of (\d+) filled on the call$/, (m) => `${m[2]} में से ${m[1]} कॉल पर भरे`], [/^AI calls back missed calls \((\d+)\)$/, (m) => `AI मिस्ड कॉल वापस करे (${m[1]})`], [/^Booked on the call · (.+)$/, (m) => `कॉल पर बुक · ${m[1]}`],
  [/^(\d+) of (\d+) filled from the message$/, (m) => `${m[2]} में से ${m[1]} संदेश से भरे`], [/^(\d+) to ask the customer$/, (m) => `ग्राहक से ${m[1]} सवाल पूछने हैं`], [/^(\d+) to ask$/, (m) => `${m[1]} पूछने हैं`],
  [/^Drive (\d+) min$/, (m) => `${m[1]} मिनट ड्राइव`], [/^Day (\d+)$/, (m) => `दिन ${m[1]}`], [/^until (.+)$/, (m) => `${m[1]} तक`],
  [/^Compare (\d+) options$/, (m) => `${m[1]} विकल्पों की तुलना`], [/^from (₹[\d,]+)$/, (m) => `${m[1]} से`],
  [/^Reply in (.+)$/, (m) => `${MIN(m[1])} में जवाब दें`], [/^Overdue (\d+ (?:min|h))$/, (m) => `${MIN(m[1])} देर`],
  [/^(\d+) people$/, (m) => `${m[1]} लोग`], [/^(\d+) days$/, (m) => `${m[1]} दिन`], [/^(\d+) \+ (\d+) on swing$/, (m) => `${m[1]} + ${m[2]} स्विंग पर`],
  [/^arrives (.+) from (.+)$/, (m) => `${m[1]} पर ${HI[m[2]] || m[2]} से पहुँचेंगे`], [/^leaves (.+)$/, (m) => `${m[1]} पर निकलेंगे`], [/^from (.+)$/, (m) => `${HI[m[1]] || m[1]} से`],
  [/^video \+(.+)$/, (m) => `वीडियो +${m[1]}`], [/^video added$/, () => 'वीडियो जोड़ा'], [/^at (.+)$/, (m) => `${HI[m[1]] || m[1]} पर`], [/^open (.+)$/, (m) => `खुला ${m[1]}`],
  [/^(\d+) on giant swing instead \((.+)\)$/, (m) => `${m[1]} लोग इसकी जगह जायंट स्विंग पर (${m[2]})`], [/^(.+) sit out \(age\/weight limit\)$/, (m) => `${m[1]} हिस्सा नहीं लेंगे (उम्र/वज़न सीमा)`],
  [/^Day (\d+), (.+): (.+)$/, (m) => `दिन ${m[1]}, ${tx(m[2])}: ${tx(m[3])}`], [/^Day (\d+) marked river closed: river activities moved to other days\.$/, (m) => `दिन ${m[1]} नदी बंद: नदी की गतिविधियाँ दूसरे दिनों पर भेजी गईं।`],
  [/^Couldn't fit: (.+)\. Add a day, change arrival or departure time, or remove something\.$/, (m) => `फ़िट नहीं हुआ: ${m[1].split(', ').map(tx).join(', ')}। एक दिन जोड़ें, समय बदलें, या कुछ हटाएँ।`],
  [/^Skipped (.+)$/, (m) => `${tx(m[1])} छोड़ा`], [/^Added back (.+)$/, (m) => `${tx(m[1])} वापस जोड़ा`], [/^(.+): (.+) → (.+)$/, (m) => `${tx(m[1])}: ${tx(m[2])} → ${tx(m[3])}`],
  [/^(\S+) \(stay\)$/, (m) => `${HI[m[1]] || m[1]} (ठहरने की जगह)`], [/^Reply window: (.+) left$/, (m) => `जवाब का समय: ${MIN(m[1])} बाकी`], [/^opened (.+)$/, (m) => `खुला ${m[1]}`], [/^From FAQ: (.+)$/, (m) => `FAQ से: ${m[1]}`],
];
function seg(t) {
  if (HI[t]) return HI[t];
  for (const [r, fn] of RX) { const m = t.match(r); if (m) return fn(m); }
  const m = t.match(/^(.+?) (\d+)$/); if (m && HI[m[1]]) return `${HI[m[1]]} ${m[2]}`;
  return null;
}
// Translate a display string to Hindi: whole-string match, patterns, then " · " / " → " parts
export function tx(t) {
  const c = String(t).trim(); if (!c) return t;
  let r = seg(c);
  if (r == null) for (const sep of [' · ', ' → ', ' | ']) {
    if (c.includes(sep)) { const ps = c.split(sep), o = ps.map(tx); if (o.some((x, i) => x !== ps[i])) { r = o.join(sep); break; } }
  }
  return r == null ? t : String(t).replace(c, r);
}
export const LangContext = createContext({ lang: 'en', t: (s) => s, locale: 'en-IN' });
export const useLang = () => useContext(LangContext);
export const makeT = (lang) => (s) => (lang === 'hi' ? tx(s) : s);
