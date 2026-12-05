import Icon from './Icon.jsx';
import { useLang } from '../lib/i18n.js';
import { rupees } from '../lib/planner.js';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber.js';

function Kpi({ value, label, money = true, tone }) {
  const n = useAnimatedNumber(value);
  return (
    <div className={`kpi ${tone || ''}`}>
      <b>{money ? rupees(n) : Math.round(n * 10) / 10 + ' h'}</b>
      <span>{label}</span>
    </div>
  );
}

export default function Header({ view, setView, openTickets, overdue, unread, missedCalls = 0, setLang, sum, customer, onExit }) {
  const { t, lang } = useLang();
  return (
    <header className="topbar">
      <div className="bar-in">
        <div className="brand">
          <span className="mark"><Icon name="route" size={20} /></span>
          <div><b>TripFlow</b><small>{customer ? t('Your Rishikesh plan') : t('Operator console')}</small></div>
        </div>
        {!customer && (
          <nav className="seg" aria-label="Sections">
            <button aria-current={view === 'plan' ? 'page' : undefined} onClick={() => setView('plan')}><Icon name="route" size={16} />{t('Plan builder')}</button>
            <button aria-current={view === 'inbox' ? 'page' : undefined} onClick={() => setView('inbox')}>
              <Icon name="chat" size={16} />{t('Inbox')}{unread > 0 && <span className="badge">{unread}</span>}
            </button>
            <button aria-current={view === 'calls' ? 'page' : undefined} onClick={() => setView('calls')}>
              <Icon name="phone" size={16} />{t('Calls')}{missedCalls > 0 && <span className="badge">{missedCalls}</span>}
            </button>
            <button aria-current={view === 'tickets' ? 'page' : undefined} onClick={() => setView('tickets')}>
              <Icon name="ticket" size={16} />{t('Tickets')}{openTickets > 0 && <span className={`badge ${overdue ? 'bad' : ''}`}>{openTickets}</span>}
            </button>
          </nav>
        )}
        <div className="bar-end">
          {customer && onExit && <button className="btn ghost sm" onClick={onExit}><Icon name="back" size={16} />{t('Back to operator view')}</button>}
          <div className="seg small" role="group" aria-label="Language">
            <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            <button aria-pressed={lang === 'hi'} onClick={() => setLang('hi')} lang="hi">हिं</button>
          </div>
        </div>
      </div>
      {sum && view === 'plan' && (
        <div className="kpis">
          <Kpi value={sum.total} label={t('group total')} />
          <Kpi value={sum.perPerson} label={t('per person')} />
          {!customer && <Kpi value={sum.own} label={t('your slots')} tone="accent" />}
          {!customer && <Kpi value={sum.commission} label={t('partner commission')} />}
          {!customer && <Kpi value={sum.drivingHours} label={t('driving')} money={false} />}
        </div>
      )}
    </header>
  );
}
