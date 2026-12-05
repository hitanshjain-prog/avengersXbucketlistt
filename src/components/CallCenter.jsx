import { useEffect, useMemo, useRef, useState } from 'react';
import { QUESTIONS } from '../lib/extract.js';
import { newCall, respond, PERSONAS, personaReply, LANGS } from '../lib/callAgent.js';
import { API, subscribe } from '../lib/channels.js';
import { ORIGINS, STAYS, INTERESTS } from '../data/catalog.js';
import { rupees } from '../lib/planner.js';
import { useLang } from '../lib/i18n.js';
import { useStored } from '../hooks/useStored.js';
import Icon from './Icon.jsx';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const IN_FRAME = typeof window !== 'undefined' && window.self !== window.top;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LABEL = Object.fromEntries(QUESTIONS.map((q) => [q.key, q.label]));
LABEL.name = 'Customer name';
const DEFAULT_CFG = { business: 'Ganga Adventures', voice: true, rate: 1.05, start: 'en', allowed: ['en', 'hi', 'hg'], greeting: '', handsFree: true, number: '', owner: '' };

// Browser voices load late in Chrome; keep the list fresh
let VOICES = [];
if (typeof speechSynthesis !== 'undefined') { VOICES = speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { VOICES = speechSynthesis.getVoices(); }; }

// Speaks a line and resolves when it's finished (or cut off)
function speak(text, lang, on, rate) {
  if (!on || typeof speechSynthesis === 'undefined') return wait(Math.min(3000, 450 + text.length * 20));
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text.replace(/₹/g, lang === 'hi' ? 'रुपये ' : 'rupees ').replace(/TF-(\d)/g, 'T F $1'));
    u.lang = LANGS[lang].tts; u.rate = rate;
    const v = VOICES.find((x) => x.lang.replace('_', '-') === u.lang) || VOICES.find((x) => x.lang.startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    let tm; const done = () => { clearTimeout(tm); res(); };
    tm = setTimeout(done, 2500 + text.length * 95);
    u.onend = done; u.onerror = done; speechSynthesis.speak(u);
  });
}

let AC = null;
const audio = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch { return null; } };
function ringback(on) {
  const ac = on && audio(); if (!ac) return wait(2600);
  const g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
  for (const f of [400, 450]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); o.stop(ac.currentTime + 4.2); }
  const t0 = ac.currentTime;
  for (const [a, b] of [[0, .4], [.6, 1], [3, 3.4], [3.6, 4]]) { g.gain.setValueAtTime(.08, t0 + a); g.gain.setValueAtTime(0, t0 + b); }
  return wait(4300);
}
function beep(on, f = 620) { const ac = on && audio(); if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = .06; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .18); }

const MIC_ERR = {
  'not-allowed': IN_FRAME ? 'This preview window blocks the microphone. Open TripFlow-preview.html from your Desktop/tripflow folder in Chrome and allow the mic.' : 'Microphone permission was denied. Click the lock icon in the address bar and allow the microphone.',
  'service-not-allowed': 'Speech recognition is blocked here. Use Chrome on localhost or the preview file.',
  'audio-capture': 'No microphone found. Plug one in or check your sound settings.',
  network: 'Speech recognition needs internet (Chrome sends audio to Google). Check your connection.',
  unsupported: 'This browser has no speech recognition. Use Chrome or Edge, or type your replies.',
};

export default function CallCenter({ askKeys, faqs, base, tickets, setTickets, newTicket, onOpenPlan, onBooked }) {
  const { t } = useLang();
  const [stored, setCfg] = useStored('tf-call', DEFAULT_CFG);
  const cfg = { ...DEFAULT_CFG, ...stored, allowed: stored.allowed?.length ? stored.allowed : DEFAULT_CFG.allowed };
  if (!cfg.allowed.includes(cfg.start)) cfg.start = cfg.allowed[0];
  const [log, setLog] = useStored('tf-calls', []);
  const [call, setCall] = useState(null);
  const [lines, setLines] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [secs, setSecs] = useState(0);
  const [me, setMe] = useState('');
  const [mic, setMic] = useState('off'); // off | listening | error
  const [micErr, setMicErr] = useState('');
  const [interim, setInterim] = useState('');
  const [showCfg, setShowCfg] = useState(false);
  const [pi, setPi] = useState(0);
  const [ring, setRing] = useState(false); // dialling
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0); // live mic level 0..1
  const [hint, setHint] = useState('');
  const run = useRef(0), callRef = useRef(null), startAt = useRef(0), end = useRef(null), meta = useRef({});
  const mutedRef = useRef(false), stream = useRef(null), raf = useRef(0), retries = useRef(0), micBad = useRef(false), busy = useRef(false), barge = useRef(false), rec = useRef(null), cfgRef = useRef(cfg), phoneSid = useRef(null);
  cfgRef.current = cfg;
  const live = call && call.phase !== 'done';
  const missed = tickets.filter((x) => x.channel === 'call' && x.status !== 'resolved' && !/\(AI call\)/.test(x.name));
  const youCalling = live && meta.current.you;

  useEffect(() => { if (!live) return; const id = setInterval(() => setSecs((Date.now() - startAt.current) / 1000), 500); return () => clearInterval(id); }, [live]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [lines.length, thinking, interim]);
  useEffect(() => () => { run.current++; stopMic(); closeMic(); if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }, []);

  // Real phone calls: the server runs the same agent and streams each turn here
  useEffect(() => subscribe((ev) => {
    if (ev.type !== 'call') return;
    if (ev.ev === 'start') {
      run.current++; phoneSid.current = ev.sid; meta.current = { transcript: [], phone: true };
      setLines([{ who: 'sys', text: t(`Real call from ${ev.from}. AI answered.`), id: Math.random() }]); startAt.current = Date.now(); setSecs(0);
    }
    if (ev.sid !== phoneSid.current) return;
    if (ev.call) { setCall(ev.call); callRef.current = ev.call; }
    if (ev.ev === 'turn') { push(ev.who, ev.text); meta.current.transcript.push([ev.who, ev.text]); }
    if (ev.ev === 'end' && ev.call) finish(ev.call, null);
  }), []);

  const push = (who, text) => setLines((L) => [...L, { who, text, id: Math.random() }]);

  async function aiSays(c, token) {
    busy.current = true; setThinking(true); await wait(350); setThinking(false);
    for (const x of c.says) {
      if (run.current !== token) { busy.current = false; return false; }
      push('ai', x);
      if (barge.current) continue; // caller started talking: show the rest, don't read it out
      setSpeaking(true); await speak(x, c.lang, cfgRef.current.voice, cfgRef.current.rate); setSpeaking(false);
    }
    busy.current = false; barge.current = false;
    // Hands-free: when it's your turn, the mic opens by itself
    if (run.current === token && c.phase !== 'done' && meta.current.you && cfgRef.current.handsFree && SR && !micBad.current && !mutedRef.current) { await wait(250); if (run.current === token) { retries.current = 0; beep(cfgRef.current.voice, 880); listen(true); } }
    return run.current === token;
  }

  function finish(c, persona) {
    stopMic(); closeMic();
    const dur = Math.round((Date.now() - startAt.current) / 1000); meta.current.dur = dur;
    const who = c.state.name || persona?.name || t('Caller');
    const transcript = meta.current.transcript || [];
    if (c.outcome === 'transferred' || c.outcome === 'ticket') {
      setTickets((L) => [newTicket({ channel: 'call', name: `${who} (AI call)`, phone: c.phone, summary: `${c.reason}. Form so far: ${summaryLine(c.state, c.meta.fields)}` }), ...L]);
    }
    if (c.outcome === 'booked') onBooked?.({ ...c.booking, name: who, phone: c.phone, size: c.state.size, start: c.state.start, days: c.state.days, channel: 'call', at: new Date().toISOString() });
    if (meta.current.ticketId) setTickets((L) => L.map((x) => (x.id === meta.current.ticketId ? { ...x, status: 'resolved', notes: [...(x.notes || []), { at: new Date().toISOString(), text: `AI called back: ${c.outcome}` }] } : x)));
    setLog((L) => [{ id: Date.now(), name: who, phone: c.phone, dir: c.direction, real: !!meta.current.phone, outcome: c.outcome || 'ended', booking: c.booking ? { id: c.booking.id, total: c.booking.total } : null, dur, lang: c.lang, at: new Date().toISOString(), transcript, state: c.state, fields: c.meta.fields }, ...L].slice(0, 40));
  }

  async function step(c, text, token, persona) {
    push('caller', text); meta.current.transcript.push(['caller', text]);
    const n = respond(c, text, { faqs });
    setCall(n); callRef.current = n; meta.current.transcript.push(...n.says.map((x) => ['ai', x]));
    if (!(await aiSays(n, token))) return null;
    if (n.phase === 'done') finish(n, persona);
    return n;
  }

  async function start({ persona = null, direction = 'in', ticket = null }) {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    stopMic(); setMicErr(''); setMic('off'); setHint(''); micBad.current = false; mutedRef.current = false; setMuted(false);
    const token = ++run.current;
    const name = direction === 'out' ? (ticket?.name || persona?.name || '').replace(/\(.*\)/, '').trim().split(' ')[0] : '';
    const c = newCall({ base, askKeys, lang: cfg.start, allowed: cfg.allowed, direction, phone: ticket?.phone || persona?.phone || t('you (browser)'), name: /unknown/i.test(name) ? '' : name, greeting: cfg.greeting, business: cfg.business });
    meta.current = { transcript: c.says.map((x) => ['ai', x]), ticketId: ticket?.id, persona, you: !persona };
    phoneSid.current = null;
    setLines([]); setCall(c); callRef.current = c; setSecs(0); startAt.current = Date.now();
    push('sys', direction === 'out' ? t(`AI is calling ${ticket?.phone || persona?.phone} back`) : persona ? t(`Incoming call from ${persona.phone}. AI answered on the first ring.`) : t('You are the caller. Speak after the agent finishes, or type.'));
    if (!persona) {
      // Feels like a real call: mic on, it rings, the agent picks up
      setRing(true);
      if (SR) await openMic();
      await ringback(cfg.voice);
      setRing(false);
      if (run.current !== token) return;
      startAt.current = Date.now(); setSecs(0); beep(cfg.voice, 520);
    }
    if (!(await aiSays(c, token))) return;
    if (!persona) return;
    const used = new Set();
    let reply = direction === 'out' ? (persona.lang === 'en' ? 'Yes! ' : 'Haan ji, ') + persona.open : persona.open;
    let cur = c;
    for (let i = 0; i < 24 && cur && cur.phase !== 'done'; i++) {
      await wait(450); if (run.current !== token) return;
      cur = await step(cur, reply, token, persona); if (!cur || cur.phase === 'done') return;
      reply = personaReply(persona, cur, used);
    }
  }

  const hangup = () => {
    run.current++; stopMic(); closeMic(); setRing(false); beep(cfgRef.current.voice, 330); if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    busy.current = false; setThinking(false); setSpeaking(false);
    if (callRef.current && callRef.current.phase !== 'done') { const c = { ...callRef.current, phase: 'done', outcome: 'hung up', reason: 'Caller hung up' }; setCall(c); finish(c, meta.current.persona); }
  };

  // Your turn as the caller (typed or spoken)
  async function submit(txt) {
    txt = (txt || '').trim(); const c = callRef.current;
    if (!txt || !c || c.phase === 'done') return;
    setMe(''); setInterim('');
    if (busy.current) { barge.current = true; if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); while (busy.current) await wait(80); }
    await step(callRef.current, txt, run.current, null);
  }

  // Opens the mic once per call: asks permission up front and drives the level meter
  async function openMic() {
    if (stream.current) return true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s; micBad.current = false;
      const ac = audio();
      if (ac) {
        const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize); let n = 0;
        const tick = () => { an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2; if (++n % 3 === 0) setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 6)); raf.current = requestAnimationFrame(tick); };
        tick();
      }
      return true;
    } catch (e) { micBad.current = true; setMic('error'); setMicErr(MIC_ERR[e.name === 'NotFoundError' ? 'audio-capture' : 'not-allowed']); return false; }
  }
  const primeMic = openMic;
  function closeMic() { cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; setLevel(0); }
  const toggleMute = () => {
    const m = !mutedRef.current; mutedRef.current = m; setMuted(m);
    stream.current?.getAudioTracks().forEach((x) => { x.enabled = !m; });
    if (m) stopMic(); else if (!busy.current) listen();
  };
  function stopMic() { const r = rec.current; rec.current = null; if (r) { r.onend = null; try { r.abort(); } catch { /* already stopped */ } } setInterim(''); setMic((m) => (m === 'error' ? m : 'off')); }

  function listen(auto = false) {
    if (!SR) { micBad.current = true; setMic('error'); setMicErr(MIC_ERR.unsupported); return; }
    if (rec.current) { rec.current.stop(); return; } // tap again = done talking
    if (busy.current) { barge.current = true; if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } // talk over the agent
    const c = callRef.current; if (!c || c.phase === 'done' || mutedRef.current) return;
    setHint('');
    const r = new SR();
    r.lang = LANGS[c.lang].sr; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    let finalText = '', heard = '', silence, noSpeech;
    // Stop on a short pause after speech, like a phone line would
    r.onresult = (e) => {
      let tmp = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += x + ' '; else tmp += x; }
      heard = (finalText + tmp).trim(); setInterim(heard);
      clearTimeout(noSpeech); clearTimeout(silence); silence = setTimeout(() => r.stop(), 1300);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      micBad.current = true; setMic('error'); setMicErr(MIC_ERR[e.error] || `Microphone error: ${e.error}`);
    };
    r.onend = () => {
      clearTimeout(silence); clearTimeout(noSpeech); if (rec.current !== r) return;
      rec.current = null; setMic((m) => (m === 'error' ? m : 'off'));
      if (heard) { submit(heard); return; }
      setInterim('');
      // Nothing heard: keep the line open a little longer, like a patient human would
      const cc = callRef.current;
      if (auto && cc && cc.phase !== 'done' && !mutedRef.current && !micBad.current) {
        if (++retries.current <= 2) setTimeout(() => listen(true), 150);
        else setHint('Didn’t hear anything. Tap the mic and speak, or type below.');
      }
    };
    noSpeech = setTimeout(() => { if (!heard) r.stop(); }, auto ? 9000 : 7000);
    rec.current = r; setMic('listening'); setMicErr('');
    try { r.start(); } catch { rec.current = null; setMic('off'); }
  }

  const switchLang = (l) => { if (!callRef.current) return; const c = { ...callRef.current, lang: l }; callRef.current = c; setCall(c); if (rec.current) { stopMic(); listen(); } };
  const toggleAllowed = (l) => {
    const allowed = cfg.allowed.includes(l) ? cfg.allowed.filter((x) => x !== l) : [...cfg.allowed, l];
    if (!allowed.length) return;
    setCfg({ ...cfg, allowed, start: allowed.includes(cfg.start) ? cfg.start : allowed[0] });
  };

  const stats = useMemo(() => {
    const n = log.length, booked = log.filter((x) => x.outcome === 'booked'), handled = log.filter((x) => x.outcome === 'booked' || x.outcome === 'ticket');
    return { n, booked: booked.length, value: booked.reduce((a, x) => a + (x.booking?.total || 0), 0), handled: n ? Math.round((handled.length / n) * 100) : 0,
      transferred: log.filter((x) => x.outcome === 'transferred').length, saved: handled.length * 8 };
  }, [log]);

  const order = call?.order || ['name', ...QUESTIONS.map((q) => q.key).filter((k) => k !== 'name' && askKeys.includes(k))];
  const filled = call ? order.filter((k) => call.meta.fields[k]).length : 0;

  return (
    <section className="calls">
      <div className="card connect callhead">
        <div className="conn">
          <span className="chan-dot phone"><Icon name="phone" size={14} /></span>
          <div><b>{t('AI call agent')}</b><small>{cfg.business} · {cfg.allowed.map((l) => LANGS[l].label).join(', ')}</small></div>
          <span className="pill live">{t('On')}</span>
        </div>
        <div className="row wrap">
          <button className="btn" disabled={live} onClick={() => { start({ persona: PERSONAS[pi % PERSONAS.length] }); setPi(pi + 1); }}><Icon name="phone" size={15} />{t('Simulate incoming call')}</button>
          <button className="btn" disabled={live} onClick={() => {
            let tk = missed[0];
            if (!tk) { tk = newTicket({ channel: 'call', name: 'Unknown caller', phone: '98100 00001', summary: 'Missed call on the office number. No message left.' }); setTickets((L) => [tk, ...L]); }
            start({ persona: PERSONAS[0], direction: 'out', ticket: tk });
          }}><Icon name="back" size={15} />{t(`AI calls back missed calls (${missed.length})`)}</button>
          <button className="btn primary callme" disabled={live || ring} onClick={() => start({})}><Icon name="phone" size={15} />{t('Call the AI yourself')}</button>
          <button className="icon-btn neutral" aria-pressed={showCfg} onClick={() => setShowCfg(!showCfg)} title={t('Call settings')}><Icon name="gear" size={17} /></button>
        </div>
      </div>

      {showCfg && (
        <div className="card callcfg fade-in">
          <div className="cfgcol">
            <h3>{t('Languages')}</h3>
            <p className="muted sm">{t('The agent only speaks the languages ticked here. It starts in one and follows the caller if they switch.')}</p>
            <div className="langgrid">
              {Object.entries(LANGS).map(([k, L]) => (
                <label key={k} className={`langopt ${cfg.allowed.includes(k) ? 'on' : ''}`}>
                  <input type="checkbox" checked={cfg.allowed.includes(k)} onChange={() => toggleAllowed(k)} />
                  <b>{L.label}</b><small>{k === 'en' ? 'Indian English' : k === 'hi' ? 'Devanagari, hi-IN voice' : 'Hindi in English letters'}</small>
                  <span className="startpick">
                    <input type="radio" name="startlang" checked={cfg.start === k} disabled={!cfg.allowed.includes(k)} onChange={() => setCfg({ ...cfg, start: k })} />{t('Start in this')}
                  </span>
                </label>
              ))}
            </div>
            <label className="field"><span>{t('Business name')}</span><input value={cfg.business} onChange={(e) => setCfg({ ...cfg, business: e.target.value })} /></label>
            <label className="field"><span>{t('Greeting (empty = short default)')}</span><input value={cfg.greeting} placeholder={`Namaste, ${cfg.business}! What would you like to book?`} onChange={(e) => setCfg({ ...cfg, greeting: e.target.value })} /></label>
          </div>
          <div className="cfgcol">
            <h3>{t('Voice')}</h3>
            <label className="tog"><input type="checkbox" checked={cfg.voice} onChange={(e) => setCfg({ ...cfg, voice: e.target.checked })} />{t('Speak out loud')}</label>
            <label className="tog"><input type="checkbox" checked={cfg.handsFree} onChange={(e) => setCfg({ ...cfg, handsFree: e.target.checked })} />{t('Hands-free: mic opens when it’s your turn')}</label>
            <label className="field"><span>{t('Speaking speed')} · {cfg.rate.toFixed(2)}×</span><input type="range" min="0.8" max="1.3" step="0.05" value={cfg.rate} onChange={(e) => setCfg({ ...cfg, rate: +e.target.value })} /></label>
            <p className="muted sm">{t('Tip: use headphones so the mic doesn’t pick up the agent’s voice. Works best in Chrome.')}</p>
          </div>
        </div>
      )}

      <div className="callstats">
        {[[stats.n, 'calls today'], [`${stats.handled}%`, 'handled without staff'], [stats.booked, 'booked on the call'], [rupees(stats.value), 'booked value'], [stats.transferred, 'passed to staff'], [`${stats.saved} min`, 'staff time saved']].map(([v, l]) => (
          <div key={l} className="cstat"><b>{v}</b><span>{t(l)}</span></div>
        ))}
      </div>

      <div className="cgrid">
        <div className="card cphone">
          {!call ? (
            <div className="empty-call">
              <span className="ring-ico"><Icon name="phone" size={28} /></span>
              <h3>{t('No call right now')}</h3>
              <p className="muted">{t('Press "Call the AI yourself" and talk to it like a real phone call, or simulate a customer to watch it work.')}</p>
              <button className="btn primary callme big" onClick={() => start({})}><Icon name="phone" size={18} />{t('Call the AI yourself')}</button>
            </div>
          ) : meta.current.you ? (
            <div className={`phoneui ${ring ? 'is-ringing' : live ? 'is-live' : 'is-ended'}`}>
              <div className="ph-top">
                <small>{ring ? t('Calling…') : live ? t('On call') : t(`Call ended · ${outcomeLabel(call.outcome)}`)}</small>
                <b>{cfg.business}</b>
                <span className="ph-timer">{ring ? '' : mmss(live ? secs : (meta.current.dur || secs))}</span>
              </div>
              <div className={`ph-avatar ${speaking ? 'talking' : ''} ${mic === 'listening' ? 'hearing' : ''}`} style={{ '--lvl': mic === 'listening' ? level : 0 }}>
                <span className="ph-rings" aria-hidden="true"><i /><i /><i /></span>
                <span className="ph-face">AI</span>
              </div>
              <div className="ph-status" aria-live="polite">
                {ring ? t('Ringing…') : !live ? (call.outcome === 'booked' ? t(`Booked · ${call.booking.id}`) : t(outcomeLabel(call.outcome)))
                  : thinking ? t('Agent is thinking…') : speaking ? t('Agent is speaking · tap the mic to interrupt')
                  : muted ? t('You are muted') : mic === 'listening' ? t('Listening… just talk') : t('Your turn')}
              </div>
              <div className="ph-captions">
                {(() => { const ai = [...lines].reverse().find((l) => l.who === 'ai'); return ai ? <p key={ai.id} className="cap ai">{ai.text}</p> : null; })()}
                {interim ? <p className="cap you live">{interim}</p> : (() => { const y = [...lines].reverse().find((l) => l.who === 'caller'); return y ? <p key={y.id} className="cap you">“{y.text}”</p> : null; })()}
              </div>
              {(micErr || hint) && <p className="note-warn mic-err">{t(micErr || hint)} {micErr && <button className="link-btn" onClick={() => { setMic('off'); setMicErr(''); micBad.current = false; openMic().then((ok) => ok && listen()); }}>{t('Try again')}</button>}</p>}
              {live && !ring && (
                <div className="ph-langs" role="group" aria-label={t('Call language')}>
                  {cfg.allowed.map((l) => <button key={l} aria-pressed={call.lang === l} onClick={() => switchLang(l)}>{LANGS[l].label}</button>)}
                </div>
              )}
              <div className="ph-controls">
                <button className={`ph-btn ${muted ? 'on' : ''}`} disabled={!live || ring} onClick={toggleMute} aria-pressed={muted}><span><Icon name={muted ? 'micoff' : 'mic'} size={22} /></span>{t(muted ? 'Unmute' : 'Mute')}</button>
                {live ? <button className="ph-btn end" onClick={hangup}><span><Icon name="phone" size={24} /></span>{t('End')}</button>
                  : <button className="ph-btn start" onClick={() => start({})}><span><Icon name="phone" size={24} /></span>{t('Call again')}</button>}
                <button className={`ph-btn ${mic === 'listening' ? 'on talk' : ''}`} disabled={!live || ring || muted || !SR} onClick={() => listen()}><span><Icon name="mic" size={22} /></span>{t(mic === 'listening' ? 'Done' : speaking ? 'Interrupt' : 'Talk')}</button>
                <button className={`ph-btn ${cfg.voice ? 'on' : ''}`} onClick={() => setCfg({ ...cfg, voice: !cfg.voice })} aria-pressed={cfg.voice}><span><Icon name="sound" size={22} /></span>{t('Speaker')}</button>
              </div>
              {live && !ring && (
                <form className="ph-type" onSubmit={(e) => { e.preventDefault(); submit(me); }}>
                  <input value={me} onChange={(e) => setMe(e.target.value)} placeholder={t('Can’t talk? Type here and press Enter')} aria-label={t('Type your reply')} />
                </form>
              )}
              <details className="ph-log">
                <summary>{t(`Transcript (${lines.filter((l) => l.who !== 'sys').length})`)}</summary>
                <div className="ctrans">
                  {lines.filter((l) => l.who !== 'sys').map((l) => <div key={l.id} className={`cline ${l.who}`}><small>{l.who === 'ai' ? t('AI agent') : t('You')}</small><p>{l.text}</p></div>)}
                  <div ref={end} />
                </div>
              </details>
            </div>
          ) : (
            <>
              <header className="chead">
                <span className={`avatar lg ${live ? 'ringing' : ''}`}>{(call.state.name || '?')[0].toUpperCase()}</span>
                <div><b>{call.state.name || t('Caller')}</b><small>{call.phone} · {meta.current.phone ? t('Phone call') : call.direction === 'out' ? t('AI call-back') : t('Incoming')}</small></div>
                <div className="seg small langseg" role="group" aria-label={t('Call language')}>
                  {cfg.allowed.map((l) => <button key={l} aria-pressed={call.lang === l} disabled onClick={() => switchLang(l)}>{LANGS[l].label}</button>)}
                </div>
                <span className={`ctime ${live ? 'live' : ''}`}>{live ? <><i className="rec" />{mmss(secs)}</> : t(outcomeLabel(call.outcome))}</span>
                {live && !meta.current.phone && <button className="btn sm danger" onClick={hangup}>{t('End')}</button>}
              </header>
              <div className={`wave ${speaking ? 'on' : mic === 'listening' ? 'in' : ''}`} aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>
              <div className="ctrans" aria-live="polite">
                {lines.map((l) => l.who === 'sys' ? <p key={l.id} className="csys">{l.text}</p> : (
                  <div key={l.id} className={`cline ${l.who}`}><small>{l.who === 'ai' ? t('AI agent') : call.state.name || t('Caller')}</small><p>{l.text}</p></div>
                ))}
                {thinking && <div className="cline ai"><p className="typing"><i /><i /><i /></p></div>}
                {interim && <div className="cline caller interim"><small>{t('Listening…')}</small><p>{interim}</p></div>}
                <div ref={end} />
              </div>
            </>
          )}
        </div>

        <div className="card cform">
          <div className="row between"><h2>{t('Lead form')}</h2><span className="muted sm">{t(`${filled} of ${order.length} filled on the call`)}</span></div>
          <div className="progress"><i style={{ width: `${(filled / order.length) * 100}%` }} /></div>
          <ol className="cq">
            {order.map((k) => {
              const f = call?.meta.fields[k], asking = live && call.lastKey === k;
              return (
                <li key={k} className={f ? 'got' : asking ? 'asking' : ''}>
                  <span className="cq-ico">{f ? <Icon name="check" size={12} /> : asking ? <i className="dot-pulse" /> : null}</span>
                  <span className="cq-l">{t(LABEL[k])}</span>
                  <span className="cq-v">{f ? showVal(k, call.state) : asking ? t('Asking…') : '—'}</span>
                </li>
              );
            })}
          </ol>
          {call?.quote && (
            <div className={`cquote ${call.outcome === 'booked' ? 'booked' : ''}`}>
              {call.outcome === 'booked'
                ? <><b><Icon name="check" size={15} />{t(`Booked on the call · ${call.booking.id}`)}</b><span>{t('Slots held for 2 hours · payment link and plan sent on WhatsApp')}</span></>
                : <><b>{t('Plan read out to the caller')}</b><span>{t('Waiting for a yes to hold the slots')}</span></>}
              <div className="row between"><span>{rupees(call.quote.total)} · {rupees(Math.round(call.quote.perPerson))} {t('per person')}</span>
                <button className="btn sm" onClick={() => onOpenPlan(call.state, call.meta.fields, meta.current.transcript)}>{t('Open in plan builder')}</button></div>
            </div>
          )}
          {call && (call.outcome === 'transferred' || call.outcome === 'ticket') && (
            <div className="cquote warn"><b>{t(call.outcome === 'ticket' ? 'Ticket raised for the bookings team' : 'Passed to staff with full context')}</b><span>{call.reason}</span></div>
          )}
        </div>

        <div className="card clog">
          <h2>{t('Recent calls')}</h2>
          {!log.length && <p className="muted sm">{t('Calls the AI takes show up here.')}</p>}
          <ul>
            {log.map((x) => (
              <li key={x.id}>
                <span className={`oc ${x.outcome.replace(' ', '-')}`}>{t(outcomeLabel(x.outcome))}</span>
                <div><b>{x.name}{x.real ? ' ☎' : ''}</b><small>{x.dir === 'out' ? '↗ ' : '↙ '}{mmss(x.dur)} · {LANGS[x.lang]?.label} · {new Date(x.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}{x.booking ? ` · ${x.booking.id} · ${rupees(x.booking.total)}` : ''}</small></div>
                {x.state && <button className="link-btn" onClick={() => onOpenPlan(x.state, x.fields, x.transcript)}>{t('Open')}</button>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="muted sm center">{t('Demo: the agent runs in your browser. Simulated calls show how it handles different customers; "Call the AI yourself" lets you talk to it with your mic.')}</p>
    </section>
  );
}

const outcomeLabel = (o) => ({ booked: 'Booked', transferred: 'To staff', ticket: 'Ticket', 'hung up': 'Hung up', ended: 'Ended' }[o] || 'Ended');
function showVal(k, s) {
  if (k === 'origin') return s.originName || (ORIGINS[s.origin] || ORIGINS.other).short;
  if (k === 'stay') return STAYS[s.stay];
  if (k === 'interests') return s.interests.map((x) => INTERESTS.find((i) => i[0] === x)[1]).join(', ');
  if (k === 'budget') return s.budget ? `${rupees(s.budget.amount)} pp` : '—';
  if (k === 'start') return new Date(s.start + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  if (k === 'members') return s.members.map((m) => `${m.a}y/${m.w}kg`).join(', ');
  return String(s[k] ?? '—');
}
export const summaryLine = (s, f) => Object.keys(f).filter((k) => k !== 'name').map((k) => `${LABEL[k] || k}: ${showVal(k, s)}`).join('; ') || 'nothing yet';
