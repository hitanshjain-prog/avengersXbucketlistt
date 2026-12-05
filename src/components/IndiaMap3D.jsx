import { useEffect, useRef, useState } from 'react';
import { INDIA, ISLANDS, W, H, project, pathOf } from '../data/indiaShape.js';
import { DESTINATIONS } from '../data/places.js';

const MAIN = pathOf(INDIA), ISL = ISLANDS.map(pathOf);
const LAYERS = 9;

// A tilted, extruded map of India you can drag to turn. Pins stand up off the map and their
// labels always face you.
export default function IndiaMap3D({ selected, onSelect }) {
  const box = useRef(null), drag = useRef(null), tops = useRef({}), labels = useRef({});
  const [rot, setRot] = useState(-3), [tilt, setTilt] = useState(42), [scale, setScale] = useState(1);
  const [idle, setIdle] = useState(true), [t, setT] = useState(0);

  useEffect(() => { // fit to the screen
    const fit = () => { const w = box.current?.clientWidth || W, h = box.current?.clientHeight || H; setScale(Math.min(1.25, (w / W) * 1.0, ((h + 80) / H) * 0.95)); };
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, []);
  useEffect(() => { // gentle sway until the user touches it
    if (!idle) return;
    let raf, start = performance.now();
    const step = (now) => { setT((now - start) / 1000); raf = requestAnimationFrame(step); };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [idle]);

  const r = idle ? rot + Math.sin(t * 0.5) * 7 : rot;
  // Labels live in a flat layer on top (crisp text, easy to tap); each frame they follow the pin tops
  useEffect(() => {
    let raf;
    const follow = () => {
      const b = box.current?.getBoundingClientRect();
      if (b) for (const id of Object.keys(DESTINATIONS)) {
        const top = tops.current[id], lab = labels.current[id]; if (!top || !lab) continue;
        const q = top.getBoundingClientRect();
        lab.style.transform = `translate(${q.left - b.left}px, ${q.top - b.top}px)`;
      }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, []);
  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY, rot: r, tilt, moved: false }; setIdle(false); setRot(r); };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    setRot(d.rot + dx * 0.35); setTilt(Math.max(15, Math.min(65, d.tilt - dy * 0.25)));
  };
  const up = () => { drag.current = null; };
  const sel = selected && DESTINATIONS[selected];
  const [sx, sy] = sel ? project([sel.lon, sel.lat]) : [W / 2, H / 2];

  return (
    <div className="map3d" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}>
      <div className="map-scene" style={{ transform: `scale(${scale})` }}>
        <div className="map-stage" style={{ transform: `rotateX(${tilt}deg) rotateZ(${r}deg)${sel ? ` translate(${(W / 2 - sx) * 0.35}px, ${(H / 2 - sy) * 0.35}px)` : ''}` }}>
          {[...Array(LAYERS)].map((_, i) => (
            <svg key={i} className="map-layer" viewBox={`0 0 ${W} ${H}`} style={{ transform: `translateZ(${-(i + 1) * 2.2}px)` }} aria-hidden="true">
              <path d={MAIN} fill={i === LAYERS - 1 ? '#03201d' : '#0a4a43'} />{ISL.map((d, n) => <path key={n} d={d} fill="#0a4a43" />)}
            </svg>
          ))}
          <svg className="map-top" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of India with five destinations">
            <defs>
              <linearGradient id="landg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset=".5" stopColor="#14b8a6" /><stop offset="1" stopColor="#0f766e" /></linearGradient>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#ffffff" strokeOpacity=".09" /></pattern>
              <radialGradient id="glow"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            </defs>
            <path d={MAIN} fill="url(#landg)" stroke="#ecfeff" strokeWidth="1.5" strokeLinejoin="round" />
            <path d={MAIN} fill="url(#grid)" />
            {ISL.map((d, n) => <path key={n} d={d} fill="#14b8a6" stroke="#ecfeff" strokeWidth="1" />)}
            {Object.values(DESTINATIONS).map((p) => { const [x, y] = project([p.lon, p.lat]); return <g key={p.id}><circle cx={x} cy={y} r={selected === p.id ? 16 : 11} fill="url(#glow)" className="pulse" /><circle cx={x} cy={y} r="4.5" fill={p.color} stroke="#fff" strokeWidth="2" /></g>; })}
          </svg>
          {Object.values(DESTINATIONS).map((p) => {
            const [x, y] = project([p.lon, p.lat]), on = selected === p.id;
            return (
              <div key={p.id} className={`pin3d ${on ? 'on' : ''} ${p.labelSide}`} style={{ left: x, top: y, '--c': p.color }}>
                <span className="pin-pole" style={{ height: p.h + (on ? 14 : 0), transform: `rotateZ(${-r}deg) rotateX(-90deg)` }} />
                <i className="pin-top" ref={(el) => { tops.current[p.id] = el; }} style={{ transform: `translateZ(${p.h + (on ? 14 : 0)}px)` }} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="pin-overlay">
        {Object.values(DESTINATIONS).map((p) => (
          <button key={p.id} ref={(el) => { labels.current[p.id] = el; }} className={`pin-tag ${p.labelSide} ${selected === p.id ? 'on' : ''}`} style={{ '--c': p.color }}
            onPointerDown={(e) => e.stopPropagation()} onClick={() => onSelect(p.id)} aria-pressed={selected === p.id}>
            <span className="pin-label"><span className="pin-emoji">{p.emoji}</span><b>{p.name}</b></span>
          </button>
        ))}
      </div>
      <p className="map-hint">Drag to turn · tap a place</p>
    </div>
  );
}
