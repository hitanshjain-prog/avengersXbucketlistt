import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import CustomerChat from './components/CustomerChat.jsx';
import OperatorLive from './components/OperatorLive.jsx';
import Icon from './components/Icon.jsx';
import './styles.css';

// #/chat      customer's assistant (share this link)
// #/live      operator screen with live data (PIN)
// #/console   the full operator console demo
// #/plan/:id  customer's editable plan (from the console)
const route = () => (location.hash.match(/^#\/(chat|live|console|plan)/) || [])[1] || '';

function Landing() {
  return (
    <div className="cust">
      <div className="cust-card landing fade-in">
        <div className="cust-brand"><span className="mark"><Icon name="route" size={22} /></span><div><b>TripFlow</b><small>for Ganga Adventures (made-up operator) · The Next Bet × bucketlistt</small></div></div>
        <h1>Every enquiry answered, every seat checked.</h1>
        <a className="land-btn primary" href="#/chat"><Icon name="chat" size={22} /><span><b>I’m a customer</b><small>Ask about prices, seats or plan a trip</small></span></a>
        <a className="land-btn" href="#/live"><Icon name="ticket" size={22} /><span><b>Operator screen</b><small>Every enquiry, what was promised, what’s open</small></span></a>
        <a className="land-btn" href="#/console"><Icon name="route" size={22} /><span><b>Full console demo</b><small>Plan builder, inbox, AI calls</small></span></a>
      </div>
    </div>
  );
}

function Root() {
  const [r, setR] = useState(route());
  useEffect(() => { const f = () => setR(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (r === 'chat') return <CustomerChat />;
  if (r === 'live') return <OperatorLive />;
  if (r === 'console' || r === 'plan') return <App />;
  return <Landing />;
}

createRoot(document.getElementById('root')).render(<Root />);
