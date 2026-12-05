import { useEffect, useState } from 'react';
import { useLang } from '../lib/i18n.js';
import Icon from './Icon.jsx';

export default function ReplyBox({ text, replyLang, setReplyLang, showOptions, setShowOptions, link, onMakeLink, onPreview }) {
  const { t } = useLang();
  const [val, setVal] = useState(text);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setVal(text); setCopied(false); }, [text]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(val); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* clipboard blocked */ }
  };
  return (
    <section className="card reply">
      <div className="row between wrap">
        <h2>{t('Reply to customer')}</h2>
        <div className="row wrap">
          <label className="inline">{t('Reply language')}
            <select value={replyLang} onChange={(e) => setReplyLang(e.target.value)}>
              <option value="en">English</option><option value="hi">हिन्दी</option><option value="hing">Hinglish</option>
            </select>
          </label>
          <label className="switch"><input type="checkbox" checked={showOptions} onChange={(e) => setShowOptions(e.target.checked)} /><span className="track" aria-hidden="true" />{t('Show other options')}</label>
        </div>
      </div>
      <p className="muted sm">{t('Nothing is sent from here. Copy it into WhatsApp.')}</p>
      <textarea rows={12} value={val} onChange={(e) => setVal(e.target.value)} aria-label="Reply text" />
      <div className="row wrap">
        <button className={`btn primary ${copied ? 'done' : ''}`} onClick={copy}><Icon name={copied ? 'check' : 'chat'} size={16} />{copied ? t('Copied') : t('Approve & copy')}</button>
        <button className="btn" onClick={onMakeLink}><Icon name="link" size={16} />{t('Create customer link')}</button>
        <button className="btn ghost" onClick={onPreview}>{t('Preview as customer')}</button>
      </div>
      {link && <p className="linkout"><Icon name="link" size={14} /> <span>{link}</span></p>}
      <p className="muted sm">{t('The customer gets their own page: they can swap options, skip activities and send it back. Their answer arrives in Tickets.')}</p>
    </section>
  );
}
