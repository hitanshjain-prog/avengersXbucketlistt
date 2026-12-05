// Bucky: bucketlistt's travel buddy. An original mascot: a cheerful bucket with sunglasses,
// a sun-hat brim and a little flag. Used as the assistant's face and as a shareable brand character.
export default function Bucky({ size = 40, mood = 'happy', className = '' }) {
  return (
    <svg className={`bucky ${className} ${mood}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Bucky">
      <defs>
        <linearGradient id="bk-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2dd4bf" /><stop offset="1" stopColor="#0f766e" /></linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#fef3c7" />
      {/* handle */}
      <path d="M17 24 Q32 4 47 24" fill="none" stroke="#334155" strokeWidth="2.6" strokeLinecap="round" />
      {/* flag on the handle */}
      <path d="M40 10 L40 3 L48 6 Z" fill="#f97316" /><line x1="40" y1="3" x2="40" y2="13" stroke="#334155" strokeWidth="1.6" />
      {/* bucket */}
      <path d="M14 24 H50 L46 52 Q45.5 55 42 55 H22 Q18.5 55 18 52 Z" fill="url(#bk-body)" />
      <rect x="12" y="21" width="40" height="6" rx="3" fill="#14b8a6" stroke="#0f766e" strokeWidth="1" />
      {/* sunglasses */}
      <rect x="19" y="31" width="11" height="7" rx="3.5" fill="#0f172a" /><rect x="34" y="31" width="11" height="7" rx="3.5" fill="#0f172a" />
      <line x1="30" y1="33.5" x2="34" y2="33.5" stroke="#0f172a" strokeWidth="2" />
      <rect x="21" y="32.2" width="4" height="1.6" rx=".8" fill="#fff" opacity=".7" /><rect x="36" y="32.2" width="4" height="1.6" rx=".8" fill="#fff" opacity=".7" />
      {/* smile and cheeks */}
      {mood === 'think' ? <path d="M27 45 Q32 43 37 45" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        : <path d="M25 43 Q32 50 39 43" fill="#7f1d1d" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />}
      <circle cx="20" cy="44" r="2.4" fill="#fda4af" opacity=".8" /><circle cx="44" cy="44" r="2.4" fill="#fda4af" opacity=".8" />
    </svg>
  );
}
