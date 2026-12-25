// Pieces both phones share: fruit pictures, the glass, the ledger and the inbox.
import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { FRUIT, ODD, GINGER, CAYENNE, uri, nameOf, juiceColor, buyLink, INK, mix } from './fruit.js';
import { amount, recipe, warning } from './house.js';
import { SAVED, canPlay, dateLabel, dateOf, list, stats, unsigned } from './orders.js';
import { DRINKER, MAKER } from './people.js';

export const Fruit = ({ id, size = 40 }) => {
  const art = id === 'ginger' ? GINGER : id === 'cayenne' ? CAYENNE : (FRUIT[id] || ODD[id])?.svg;
  return art ? <img className="fruit" src={uri(art)} width={size} height={size} alt="" /> : <span className="bag" style={{ width: size, height: size }} aria-hidden="true">{id[0].toUpperCase()}</span>;
};

export function Glass({ items, size = 150, fill = 1, extras = {} }) {
  const junk = Object.keys(extras).slice(0, 3), one = junk.length === 1;
  const id = useId().replace(/\W/g, ''), col = juiceColor(items), top = 24 + (1 - fill) * 116;
  return (
    <svg className="glass" viewBox="0 0 120 150" width={size} height={size * 1.25} aria-hidden="true">
      <clipPath id={id}><path d="M14 8h92l-11 126q-1 10-12 10H37q-11 0-12-10z" /></clipPath>
      <path d="M14 8h92l-11 126q-1 10-12 10H37q-11 0-12-10z" fill="#fff" opacity=".6" />
      <g clipPath={`url(#${id})`}>
        {fill > 0 ? <motion.g initial={{ y: 130 }} animate={{ y: 0 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.3, 1] }}>
          <path className="slosh" d={`M-60 ${top}q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0V160H-60z`} fill={col} />
          <rect x="26" y={top + 12} width="9" height="140" rx="4" fill={mix(col, '#ffffff', 0.4)} transform="rotate(-4 30 90)" />
        </motion.g> : null}
      </g>
      {fill === 1 ? junk.map((k, i) => <image key={k} href={uri((ODD[k] || FRUIT[k]).svg)} x={one ? 34 : [18, 60, 38][i]} y={one ? 4 : [12, 6, 58][i]} width={one ? 50 : 40} height={one ? 50 : 40} />) : null}
      <path d="M14 8h92l-11 126q-1 10-12 10H37q-11 0-12-10z" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

// What fell in that he never asked for. Orders from before this was kept got a duck.
export const extrasOf = (o) => o.extras || (o.crushed ? { '!duck': 1 } : {});
const sorted = (w) => Object.entries(w || {}).sort((a, b) => b[1] - a[1]);

export const Recipe = ({ o, missing = [] }) => {
  const ids = [...Object.entries(o.items).sort((a, b) => b[1] - a[1]).map(([k]) => k), ...(o.ginger ? ['ginger'] : [])], words = recipe(o);
  return <ul className="recipe">{ids.map((id, i) => <li key={id} className={missing.includes(id) ? 'out' : ''}><Fruit id={id} size={36} /><span>{words[i]}{missing.includes(id) ? <b> (out)</b> : null}</span></li>)}{sorted(extrasOf(o)).map(([id, n]) => <li key={id}><Fruit id={id} size={36} /><span>{amount(id, n)}</span></li>)}</ul>;
};

// The losing glass, item by item: what he sliced himself, and what the press squeezed in with it.
const Pile = ({ title, w, flat }) => (sorted(w).length ? <><h3>{title}</h3><ul className={flat ? 'flat' : ''}>{sorted(w).map(([id, n]) => <li key={id}><Fruit id={id} size={38} />{amount(id, n)}</li>)}</ul></> : null);
export function Fell({ o }) {
  const rest = { ...extrasOf(o) }; Object.entries(o.items).forEach(([k, n]) => { const more = n - (o.sliced?.[k] || 0); if (more > 0) rest[k] = more; });
  return <div className="fell"><h2>Look what ended up in your glass</h2><Pile title="You sliced" w={o.sliced} /><Pile title="The press threw in" w={rest} flat /></div>;
}

export const REVIEWS = ['Exquisite', 'Drank it standing up', `Better than the $${SAVED} one`];

// Frames a drawn signature on its own ink, so a small one, or one that ran off the box, still shows whole.
function inkBox(d) {
  const pts = [...d.matchAll(/[ML](-?\d+) (-?\d+)/g)].map((m) => [+m[1], +m[2]]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(40, Math.max(...xs) - x), h = Math.max(20, Math.max(...ys) - y);
  return `${x - 5} ${y - 5} ${w + 10} ${h + 10}`;
}
export const Mark = ({ m }) => (m === 'stamp' ? <span className="stamp">Received</span>
  : m ? <span className="signed"><svg className="sig" viewBox={inkBox(m)} aria-hidden="true"><path d={m} /></svg>Signed</span>
    : <span className="stamp none">Unsigned</span>);

// The piggy bank fills with juice: ten juices to the brim, then it starts again.
function Pig({ saved, count }) {
  const n = count % 10 || (count ? 10 : 0), top = 150 - n * 12, id = useId().replace(/\W/g, '');
  const body = 'M62 62C48 40 40 30 36 18c14 0 28 8 38 20C96 26 130 22 160 24c48 4 82 32 84 66 1 22-10 40-28 52l-4 26q-1 6-7 6h-16q-6 0-7-6l-2-12c-20 4-42 4-62 0l-2 12q-1 6-7 6h-16q-6 0-7-6l-5-24c-12-8-20-16-26-26l-18-4q-6-1-6-7V84q0-6 6-7l10-2c2-5 3-9 7-13z';
  return (
    <svg className="pig" viewBox="0 0 290 182" role="img" aria-label={`Piggy bank, $${saved} saved, ${n} of 10 juices to a full pig`}>
      <clipPath id={id}><path d={body} /></clipPath>
      <path d="M242 74c16 2 26-6 22-16s-18-2-10 6 22 2 26-8" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d={body} fill="#ffd3dc" />
      <g clipPath={`url(#${id})`}><path className="slosh" d={`M-60 ${top}q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V190H-60z`} fill="#e23b5a" /></g>
      <path d={body} fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M132 34h44" stroke={INK} strokeWidth="8" strokeLinecap="round" /><circle cx="72" cy="78" r="6" fill={INK} /><path d="M46 90v10" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <text x="156" y="112" textAnchor="middle">${saved}</text>
    </svg>
  );
}

// ---------- the ledger ----------
export function Ledger({ s, maker, onUnlog }) {
  const st = stats(s), [all, setAll] = useState(false), n = unsigned(s).length;
  const rows = [...s.ledger].reverse(), start = s.day - 27 - ((dateOf(s, s.day - 27).getDay() + 7) % 7);
  const cells = Array.from({ length: s.day - start + 1 }, (_, i) => start + i);
  return (
    <section className="ledger" aria-labelledby={maker ? 'led-k' : 'led-b'}>
      <h2 id={maker ? 'led-k' : 'led-b'}>The Juice Ledger</h2>
      <div className="money"><Pig saved={st.saved} count={st.count} /><p><b>${st.saved} saved.</b> {st.count} juices at ${SAVED} each, because two down the road cost $26. Groceries don’t count. That’s just how the math works.</p></div>
      <p className="streak"><b>{st.streak}</b> {st.streak === 1 ? 'day' : 'days'} in a row{maker ? `, ${st.week} in the last week` : ''}</p>
      <div className="wall" role="img" aria-label={`Juice calendar for the last four weeks. ${cells.filter((d) => s.ledger.some((e) => e.day === d)).length} days with juice.`}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <i key={i}>{d}</i>)}
        {cells.map((d) => { const e = s.ledger.filter((x) => x.day === d); return <span key={d} className={(e.length ? 'has' : '') + (d === s.day ? ' today' : '')} style={e.length ? { '--j': juiceColor(e[e.length - 1].items) } : undefined}>{e.length > 1 ? e.length : dateOf(s, d).getDate()}</span>; })}
      </div>
      {maker ? <div className="award"><p>Employee of the month</p><b>{MAKER}</b><p>{n ? `${n} ${n === 1 ? 'juice is' : 'juices are'} waiting for ${DRINKER}’s signature.` : `Every juice signed for by ${DRINKER}.`} Runner-up: nobody.</p></div> : null}
      <ol className="rows">
        {(all ? rows : rows.slice(0, 4)).map((e) => (
          <li key={e.no}>
            <span className="dot" style={{ background: juiceColor(e.items) }} />
            <div><b>{e.name}</b><span>{dateLabel(s, e.day)}{e.signed && e.review != null ? `. “${REVIEWS[e.review]}”` : ''}</span></div>
            {maker && !e.signed ? <button type="button" className="text" onClick={() => onUnlog(e.no)}>Undo</button> : null}
            <Mark m={e.signed} />
          </li>
        ))}
      </ol>
      {rows.length > 4 ? <button type="button" className="text" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button> : null}
      {s.ledger.some((e) => e.sample) ? <p className="fine">The first six juices are samples, so the page is not empty.</p> : null}
    </section>
  );
}

// ---------- the inbox ----------
// Every email, written once. `answer` buttons work only while the order is still waiting for that answer.
function letter(m, s) {
  const o = m.order, live = o && s.order?.no === o.no ? s.order.status : null;
  return {
    open: { subject: 'The juice bar is open', body: <p>You pressed the button. Now tell {MAKER} what you want by playing for it.</p>, go: ['Make my juice', 'juice'], done: s.order ? 'You already have an order in.' : !canPlay(s) && 'This one is used up. Press the button for another.' },
    order: { subject: `Juice request: ${o?.name}`, body: <><p>{DRINKER} wants a <b>{o?.name}</b>. {o && (o.crushed ? `${DRINKER} ran out of time, so the press squeezed everything in the crate into one glass. Good luck.` : warning(o.items, o.ginger))}</p>{o ? <Recipe o={o} /> : null}</>, answer: true, done: live !== 'waiting' && { making: 'You said it’s in progress.', missing: 'You said ingredients are missing.', bought: `${DRINKER} has the groceries coming.` }[live] || (live !== 'waiting' && 'This one is finished.') },
    making: { subject: `${o?.name} is in progress`, body: <p>{MAKER} is on it. The juicer is loud. That is how you know it’s real.</p>, go: ['Track it', 'juice'] },
    missing: { subject: `Production halted: ${list(o?.missing || [])}`, body: <><p>{MAKER} can’t make your {o?.name} without {list(o?.missing || [])}. It’s your juice, so it’s your grocery order.</p><Shop ids={o?.missing || []} /></>, buy: true, done: live !== 'missing' && (live === 'bought' ? `Bought. ${MAKER} knows.` : 'All sorted.') },
    bought: { subject: `${DRINKER} bought the ${list(o?.missing || [])}`, body: <p>When the groceries land, tap Restocked and the {o?.name} order carries on by itself.</p>, go: ['Open the juice desk', 'desk'], done: live !== 'bought' && 'Already restocked.' },
    delivered: { subject: `Delivered: ${o?.name}`, body: <p>It’s in your hands. Company policy says you sign for it.</p>, go: ['Sign for it', 'juice'], done: !!s.ledger.find((e) => e.no === o?.no)?.signed && 'Signed.' },
    closed: { subject: `Did you make the ${o?.name}?`, body: <p>{{ cancel: `${DRINKER} poured this one out before you answered.`, stale: `${DRINKER} says it never arrived, so the order is closed.`, new: `${DRINKER} pressed the button for a new juice, so this older order is closed.` }[m.why]} If you made it anyway, count it.</p>, count: true, done: s.ledger.some((e) => e.no === o?.no) && 'Counted.' },
    empty: { subject: 'The fridge is too empty to juice', body: <p>{DRINKER} wants to play, but there aren’t two ingredients ticked. Tick what you have, or go shopping.</p>, go: ['Check the fridge', 'desk'] },
    vetoed: { subject: `${o?.name} has been vetoed`, body: <p>{MAKER} used this month’s only veto. You can order again, and the next one can’t be refused.</p>, go: ['Order something else', 'juice'], done: !!s.order && 'You ordered again.' },
    signed: { subject: `Signed for: ${o?.name}`, body: <p>{m.review == null ? `${DRINKER} says it arrived.` : `${DRINKER}’s review: “${REVIEWS[m.review]}”.`} It’s in the ledger for good. That’s ${SAVED} saved.</p>, go: ['See the ledger', 'desk'] },
  }[m.type];
}

export const Shop = ({ ids }) => (
  <ul className="shop">{ids.map((id) => <li key={id}><Fruit id={id} size={40} /><b>{nameOf(id)}</b><a href={buyLink(id)} target="_blank" rel="noreferrer">Find on Amazon</a></li>)}</ul>
);

export function Mail({ s, go, who, open, setOpen, goTab, actions }) {
  const box = s.mail[who], m = box.find((x) => x.id === open);
  const when = (d) => (d === s.day ? 'Today' : d === s.day - 1 ? 'Yesterday' : dateLabel(s, d, { month: 'short', day: 'numeric' }));
  const top = useRef(null);
  useEffect(() => { if (m) { top.current?.focus({ preventScroll: true }); if (!m.read) go('read', { who, id: m.id }); } }, [m?.id]);
  if (m) {
    const L = letter(m, s);
    return (
      <article className="mail">
        <button type="button" className="text back" onClick={() => setOpen(null)}>Back to inbox</button>
        <h2 ref={top} tabIndex={-1}>{L.subject}</h2>
        <p className="from"><b>JuiceTracker</b> to {who === 'drinker' ? DRINKER : MAKER}, {when(m.day).toLowerCase()}</p>
        {L.body}
        {L.done ? <p className="done">{L.done}</p> : null}
        {L.answer && !L.done ? actions(m) : null}
        {L.buy && !L.done ? <button type="button" className="btn" onClick={() => go('bought')}>I bought them</button> : null}
        {L.count && !L.done ? <button type="button" className="btn plain" onClick={() => go('count', m.id)}>I did make it</button> : null}
        {L.go && !L.done ? <button type="button" className="btn" onClick={() => goTab(L.go[1])}>{L.go[0]}</button> : null}
      </article>
    );
  }
  return (
    <section className="inbox">
      <h2>Inbox</h2>
      {box.length ? <ul>{box.map((x) => (
        <li key={x.id}><button type="button" className={x.read ? '' : 'new'} onClick={() => setOpen(x.id)}><span>JuiceTracker <i>{when(x.day)}</i></span><b>{letter(x, s).subject}</b>{x.read ? null : <em>New</em>}</button></li>
      ))}</ul> : <p className="empty">Nothing yet. {who === 'drinker' ? 'Press the button on the shelf and an email lands here.' : `${DRINKER}’s juice requests land here.`}</p>}
    </section>
  );
}
