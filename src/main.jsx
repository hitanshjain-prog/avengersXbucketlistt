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

// First screen: who are you?
function Landing() {
  return (
    <div className="start">
      <div className="start-in fade-in">
        <div className="brandline"><span className="mark"><Icon name="route" size={20} /></span>TripFlow × bucketlistt</div>
        <h1>Your <em>bucket list</em>,<br />booked in one chat.</h1>
        <p>Rishikesh · Mussoorie · Manali · Jaipur · Goa</p>
        <a className="role primary" href="#/chat"><span className="big-emoji">🎒</span><span><b>I’m a traveller</b><small>Explore the 3D map, chat, check live seats, book</small></span></a>
        <a className="role" href="#/live"><span className="big-emoji">🧑‍✈️</span><span><b>I run an activity business</b><small>See your enquiries, promises, holds and seats</small></span></a>
        <p className="tiny">Built by team avengers for The Next Bet. Operators are sample businesses and no payments are taken. <a href="#/console" style={{ color: 'inherit' }}>Full console demo</a></p>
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
