// Text that types itself in when it changes, so a new line is noticed instead of silently replacing the old one.
// Screen readers get the whole sentence at once. The untyped part still takes up its space, so nothing jumps.
// A tap finishes the line early. With "reduce motion" on, the line appears whole and its box flashes once.
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

const PER_TICK = 2, TICK = 28;   // about 70 characters a second: quicker than reading, slow enough to see

export default function Typed({ text, as: Tag = 'span', className = '' }) {
  const still = useReducedMotion();
  const [n, setN] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) { setN(text.length); return; }
    setN(0);
    const id = setInterval(() => setN((k) => { if (k >= text.length) { clearInterval(id); return k; } return k + PER_TICK; }), TICK);
    return () => clearInterval(id);
  }, [text, still]);
  const done = n >= text.length;
  return (
    <Tag className={`typed ${className}` + (done ? ' done' : '')} key={still ? text : undefined} onClick={done ? undefined : () => setN(text.length)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, n)}{done ? null : <><i className="caret" /><span className="rest">{text.slice(n)}</span></>}</span>
    </Tag>
  );
}

// A sentence that names a row, a column or a family. Names arrive wrapped as {r:Food}, {c:Countries} or {f:Sounds like the weather}
// and are drawn as the same coloured tags as the grid headers, so they read as names and not as odd English.
export function Named({ text }) {
  return text.split(/(\{[rcf]:[^}]+\})/).map((bit, i) => {
    const m = bit.match(/^\{([rcf]):([^}]+)\}$/);
    return m ? <i key={i} className={'kind ' + { r: 'row', c: 'col', f: 'fam' }[m[1]]}>{m[2]}</i> : bit;
  });
}
export const plain = (text) => (text || '').replace(/\{[rcf]:([^}]+)\}/g, '$1');
