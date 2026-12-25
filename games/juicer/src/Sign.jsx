// Signing for a juice: draw with a finger, or use the stamp.
import { useRef, useState } from 'react';
import { Glass, REVIEWS, extrasOf } from './parts.jsx';
import { DRINKER } from './people.js';

export default function Sign({ e, more, onSign, onAll }) {
  const [d, setD] = useState(''), [review, setReview] = useState(0), pen = useRef(false);
  const within = (v, max) => Math.round(Math.max(3, Math.min(max - 3, v))); // the pen stops at the edge of the box
  const at = (ev) => { const b = ev.currentTarget.getBoundingClientRect(); return `${within(((ev.clientX - b.left) / b.width) * 300, 300)} ${within(((ev.clientY - b.top) / b.height) * 110, 110)}`; };
  return (
    <section className="sign">
      <h1>Sign for your juice</h1>
      <div className="slip">
        <Glass items={e.items} size={84} extras={extrasOf(e)} />
        <div><b>{e.name}</b><span>No. {e.no}. One glass, received cold.</span></div>
        <fieldset><legend>Your review</legend>{REVIEWS.map((r, i) => <label key={r}><input type="radio" name={'rev' + e.no} checked={review === i} onChange={() => setReview(i)} />{r}</label>)}</fieldset>
        <svg className="pad" viewBox="0 0 300 110" role="img" aria-label="Signature box. Draw your name, or use the stamp button below."
          onPointerDown={(ev) => { try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* pointer gone */ } pen.current = true; const p = at(ev); setD((x) => `${x}M${p}l0 0`); }}
          onPointerMove={(ev) => { if (pen.current) { const p = at(ev); setD((x) => (x.length < 6000 ? `${x}L${p}` : x)); } }}
          onPointerUp={() => { pen.current = false; }} onPointerCancel={() => { pen.current = false; }}>
          <line x1="20" y1="86" x2="280" y2="86" />{d ? <path d={d} /> : <text x="150" y="58" textAnchor="middle">{DRINKER}, sign here</text>}
        </svg>
        <div className="pair">
          {d ? <><button type="button" className="btn" onClick={() => onSign({ no: e.no, mark: d, review })}>Sign for it</button><button type="button" className="text" onClick={() => setD('')}>Clear</button></>
            : <button type="button" className="btn plain" onClick={() => onSign({ no: e.no, mark: 'stamp', review })}>Just stamp it</button>}
        </div>
      </div>
      {more > 0 ? <p>{more} more after this one. <button type="button" className="text" onClick={onAll}>Stamp them all</button></p> : null}
    </section>
  );
}
