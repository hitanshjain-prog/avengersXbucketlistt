// Answers a customer question from the operator's FAQs.
// Optional: set VITE_AI_URL to an endpoint of yours that calls an LLM with the same inputs
// and returns { answer, covered }. Without it, simple keyword matching is used.
const AI_URL = (() => { try { return import.meta.env?.VITE_AI_URL || ''; } catch { return ''; } })();

function matchFaq(q, faqs) {
  const words = q.toLowerCase().match(/[a-z]{3,}/g) || [];
  let best = null, score = 0;
  for (const f of faqs) {
    const t = (f.q + ' ' + f.a).toLowerCase(), n = words.filter((w) => t.includes(w)).length;
    if (n > score) { score = n; best = f; }
  }
  return score >= 2 ? best : null;
}

export async function answerQuestion(q, { faqs, planText, lang }) {
  if (AI_URL) {
    try {
      const r = await fetch(AI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, faqs, planText, lang }) });
      if (r.ok) { const j = await r.json(); return { answer: j.answer, covered: !!j.covered, source: j.covered ? 'From FAQ' : null }; }
    } catch { /* fall back to local matching */ }
  }
  const f = matchFaq(q, faqs);
  return f ? { answer: f.a, covered: true, source: `From FAQ: ${f.q}` } : { answer: null, covered: false };
}
