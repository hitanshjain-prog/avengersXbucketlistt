import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import PayPage from './components/PayPage.jsx';
import CustomerChat from './components/CustomerChat.jsx';
import OperatorLive from './components/OperatorLive.jsx';
import Icon from './components/Icon.jsx';
import './styles.css';
import { captureOAuthRedirect } from './lib/db.js';

// Back from Google sign-in? Save the session and go back to where the person started
const oauth = captureOAuthRedirect();
if (oauth?.error) { try { localStorage.setItem('tf-oauth-error', oauth.error); } catch { /* ignore */ } }

// #/chat      customer's assistant (share this link)
// #/live      operator screen with live data (PIN)
// #/console   the full operator console demo
// #/plan/:id  customer's editable plan (from the console)
const route = () => (location.hash.match(/^#\/(chat|live|console|plan|pay)/) || [])[1] || '';

// First screen: who are you?
function Landing() {
  return (
    <div className="start">
      <div className="start-in fade-in">
        <div className="brandline"><span className="mark"><Icon name="route" size={20} /></span>TripFlow × bucketlistt</div>
        <h1>Your <em>bucket list</em>,<br />booked in one chat.</h1>
        <p>Rishikesh · Mussoorie · Manali · Jaipur · Goa · Jim Corbett · Tehri · Mount Abu · Ranthambore · Jawai</p>
        <a className="role primary" href="#/chat"><span className="big-emoji">🎒</span><span><b>I’m a traveller</b><small>Explore the 3D map and plan with Bucky 🪣, your AI travel buddy</small></span></a>
        <a className="role" href="#/live"><span className="big-emoji">🧑‍✈️</span><span><b>I run an activity business</b><small>Sign in or create your operator account</small></span></a>
        <a className="role" href="#/console/calls"><span className="big-emoji">📞</span><span><b>AI call agent</b><small>Talk to Bucky on a call — ask prices, seats and book. Or call +1 737 221 2163</small></span></a>
        <a className="role" href="https://www.chatbase.co/hfQOqI6b5RltGwGsXpzQL/help" target="_blank" rel="noreferrer"><span className="big-emoji">❓</span><span><b>Help centre</b><small>Quick answers on prices, safety, weather and bookings</small></span></a>
        <p className="tiny">Built by team avengers for The Next Bet. Operators are sample businesses and no payments are taken. <a href="#/console" style={{ color: 'inherit' }}>Full console demo</a></p>
      </div>
    </div>
  );
}

function Root() {
  const [r, setR] = useState(route());
  useEffect(() => { const f = () => setR(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (r === 'pay') return <PayPage token={(location.hash.split('/')[2] || '').slice(0, 36)} />;
  if (r === 'chat') return <CustomerChat />;
  if (r === 'live') return <OperatorLive />;
  if (r === 'console' || r === 'plan') return <App />;
  return <Landing />;
}

createRoot(document.getElementById('root')).render(<Root />);
