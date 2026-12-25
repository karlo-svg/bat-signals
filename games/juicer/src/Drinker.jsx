// The drinker's phone: the box on his shelf, his inbox, and the juice page.
import { useState } from 'react';
import { motion } from 'motion/react';
import Game, { count } from './Game.jsx';
import { Fruit, Glass, Ledger, Mail, Recipe, Shop, Fell, extrasOf } from './parts.jsx';
import { FRUIT, EXTRAS, STAPLES, juiceColor, ground, nameOf } from './fruit.js';
import { MENU, POURS, nameCrushed, nameGlass, poursIn, recipe, warning } from './house.js';
import { canPlay, dateLabel, list, missingFor, stale, tooSpicy, unsigned, wishId } from './orders.js';
import { DRINKER, MAKER } from './people.js';
import Sign from './Sign.jsx';

const light = () => ({ off: ['off', 'The light is off. Press it when you want juice.'], pressed: ['amber', 'The juice bar is open. Go play for your juice.'], waiting: ['amber', `Glowing amber. ${MAKER} has your order.`], making: ['green', 'Green. Juice is being made.'], missing: ['red', 'Red. An ingredient is missing. Check your email.'], bought: ['red', 'Red until the groceries land.'] });

export default function Drinker({ s, go, tab, setTab, open, setOpen }) {
  const color = tab !== 'juice' ? '#ffc02e' : s.order ? juiceColor(s.order.items) : unsigned(s)[0] ? juiceColor(unsigned(s)[0].items) : s.play?.poured.length ? juiceColor(count(s.play.poured)) : '#ffc02e';
  return (
    <div className="screen" style={{ '--ground': tab === 'mail' ? '#ffffff' : ground(color) }}>
      {tab === 'shelf' ? <Shelf s={s} go={go} setTab={setTab} /> : null}
      {tab === 'mail' ? <Mail s={s} go={go} who="drinker" open={open} setOpen={setOpen} goTab={setTab} /> : null}
      {tab === 'juice' ? <Juice s={s} go={go} /> : null}
    </div>
  );
}

function Shelf({ s, go, setTab }) {
  const old = stale(s), [c, text] = old ? ['amber', `Still lit from ${dateLabel(s, s.order.day, { weekday: 'long' })}. Press it to start a new juice.`] : light()[s.order ? s.order.status : s.light];
  return (
    <section className="shelf">
      <h1>One button. One juice.</h1>
      <div className={'boxy ' + c}>
        <i className="led" />
        <motion.button type="button" className="plunger" whileTap={{ y: 12 }} onClick={() => (s.order && !old ? setTab('juice') : go('press'))} aria-label="Press the juice button" />
        <span>JUICE</span>
      </div>
      <p role="status"><b>{text}</b></p>
      {s.light === 'pressed' || s.order?.status === 'missing' ? <button type="button" className="btn" onClick={() => setTab('mail')}>Open the email</button> : null}
      <p className="fine">This is a stand-in for the real box on {DRINKER}’s shelf.</p>
    </section>
  );
}

function Juice({ s, go }) {
  const [picked, setPicked] = useState(null);
  const waiting = unsigned(s), sign = waiting[0], old = sign && sign.day < s.day;
  // Everything in the fridge is on offer. Ginger is picked like the rest, but it flies past instead of dropping.
  const stocked = [...s.fridge.filter((k) => k !== 'ginger'), ...(s.fridge.includes('ginger') ? ['ginger'] : [])];
  const chosen = (picked || [...stocked.slice(0, 4), 'ginger']).filter((k) => stocked.includes(k)), crate = chosen.filter((k) => k !== 'ginger');
  if (s.order) return <Track s={s} go={go} />;
  if (s.play) {
    return <Game play={s.play} hasGinger={s.play.zing !== false && s.fridge.includes('ginger')} onChange={(p) => go('play', p)} onQuit={() => go('play', null)}
      onFull={(p) => { const items = count(p.poured); go('order', { name: p.crushed ? nameCrushed(p.extras) : nameGlass(items), items, ginger: p.ginger, aim: p.aim, crushed: p.crushed, sliced: p.sliced, extras: p.extras, began: p.began }); }} />;
  }
  const start = (kinds, aim) => go('play', { began: s.day, crate: kinds, zing: aim ? !!aim.ginger : chosen.includes('ginger'), poured: [], ginger: false, goal: aim ? poursIn(aim.items) : POURS, aim: aim?.id || null });
  const toggle = (id) => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const enough = stocked.filter((k) => k !== 'ginger').length > 1, all = chosen.length === stocked.length;
  const open = canPlay(s);
  const signing = sign ? <Sign key={sign.no} e={sign} more={waiting.length - 1} onSign={(d) => go('sign', d)} onAll={() => go('stampAll')} /> : null;
  return (
    <>
      {old ? null : signing}
      <section className="start">
        <h1>{open ? 'What are you drinking?' : 'Press the button on the box'}</h1>
        {s.flat != null ? <p className="done">Your unfinished glass from {dateLabel(s, s.flat, { weekday: 'long' })} went flat, so it’s been poured out.{open ? '' : ' Press the button for a new one.'}</p> : null}
        <p role="status">{open ? `Fill the glass before the press comes down. Whatever is in it, ${MAKER} makes.` : 'One press gets you one juice. This page opens by itself a few seconds after you press.'}</p>
        {open ? <fieldset className="crate">
          <legend>Tap what goes in the crate</legend>
          <div>{stocked.map((id) => <button key={id} type="button" aria-pressed={chosen.includes(id)} onClick={() => toggle(id)}><Fruit id={id} size={52} />{nameOf(id)}</button>)}</div>
          <p className="fine">{chosen.length} of {stocked.length} picked. More kinds means fewer matches.</p>
          <button type="button" className="text" onClick={() => setPicked(all ? [] : stocked)}>{all ? 'Clear all' : 'Pick everything'}</button>
        </fieldset> : stocked.length ? <><h2 className="instock">In the fridge today</h2><ul className="stocked">{stocked.map((id) => <li key={id}><Fruit id={id} size={44} />{nameOf(id)}</li>)}</ul></> : null}
        {enough ? open && <button type="button" className="btn" disabled={crate.length < 2} onClick={() => start(crate)}>{crate.length < 2 ? 'Pick at least two to drop' : 'Start the press'}</button> : (
          <>
            <p className="done">There’s not enough in the fridge to play. Buy something, or tell {MAKER} to check it.</p>
            <Shop ids={STAPLES.filter((k) => !stocked.includes(k)).slice(0, 4)} />
            <button type="button" className="btn" disabled={s.nudged === s.day} onClick={() => go('nudge')}>{s.nudged === s.day ? `${MAKER} has been told` : `Tell ${MAKER} it’s empty`}</button>
          </>
        )}
      </section>
      <section className="menu">
        <h2>{open ? 'Or go for a house juice' : 'The house juices'}</h2>
        <p>{open ? 'Slice exactly this to get it. One wrong slice and it’s a different juice.' : 'Press the button first, then play for one of these.'}</p>
        <ul>{MENU.map((m) => { const out = missingFor(s, m).filter((k) => k !== 'ginger'), wished = out.every((id) => s.wishes.some((w) => w.id === id)); return (
          <li key={m.id}><Glass items={m.items} size={46} /><div><b>{m.name}</b><span>{recipe({ items: m.items }).join(', ')}</span>{out.length ? <span className="outof">Out of {list(out)}</span> : null}</div>
            {out.length ? <button type="button" className="small" disabled={wished} onClick={() => out.forEach((id) => go('wish', id))} aria-label={wished ? `${list(out)} already wished for` : `Wish for ${list(out)}`}>{wished ? 'Wished' : 'Wish'}</button>
              : open && <button type="button" className="small solid" onClick={() => start(Object.keys(m.items), m)} aria-label={`Play for ${m.name}`}>Play</button>}</li>); })}</ul>
      </section>
      {old ? signing : null}
      <Wishes s={s} go={go} />
      <Ledger s={s} />
    </>
  );
}

function Wishes({ s, go }) {
  const [text, setText] = useState(''), [msg, setMsg] = useState('');
  const add = (e) => {
    e.preventDefault(); const t = text.trim();
    if (!t) return setMsg('Type an ingredient first.');
    if (tooSpicy(t)) return setMsg(`Denied. ${DRINKER} hates spicy. Who is this?`);
    const id = wishId(t), had = s.wishes.some((w) => w.id === id);
    go('wish', id); setMsg(`${nameOf(id)} is ${had ? 'already ' : ''}on the list.`); setText('');
  };
  const ideas = Object.keys(FRUIT).filter((k) => !FRUIT[k].custom && !s.fridge.includes(k) && !s.wishes.some((w) => w.id === k)).sort((a, b) => EXTRAS.includes(a) - EXTRAS.includes(b)).slice(0, 6);
  const todo = s.wishes.filter((w) => w.state === 'wished');
  return (
    <section className="wishes">
      <h2>Your wishlist</h2>
      <p>Wish for it, buy it, and it drops into your next game.</p>
      <form onSubmit={add}><label htmlFor="wish">Add an ingredient</label><div><input id="wish" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" aria-describedby="wish-m" /><button className="small solid">Add</button></div><p id="wish-m" className="msg" role="status">{msg}</p></form>
      {ideas.length ? <div className="ideas" role="group" aria-label="Suggestions">{ideas.map((id) => <button key={id} type="button" onClick={() => { go('wish', id); setMsg(`${nameOf(id)} is on the list.`); }}><Fruit id={id} size={30} />{nameOf(id)}</button>)}</div> : null}
      {todo.length ? <Shop ids={todo.map((w) => w.id)} /> : null}
      {s.wishes.some((w) => w.state === 'in') ? <p className="done">In the fridge now: {list(s.wishes.filter((w) => w.state === 'in').map((w) => w.id))}.</p> : null}
    </section>
  );
}

const STEPS = ['Ordered', 'Juicing', 'Delivered'];
function Track({ s, go }) {
  const o = s.order, halted = o.status === 'missing' || o.status === 'bought', at = o.status === 'making' ? 1 : 0, old = stale(s);
  const aim = MENU.find((m) => m.id === o.aim), missed = aim && aim.name !== o.name;
  const head = { waiting: o.crushed ? 'Womp womp' : o.name, making: 'Juice in progress', missing: 'Production halted', bought: 'Groceries on the way' }[o.status];
  const text = {
    waiting: o.crushed ? 'You ran out of time, so the press squeezed everything in the crate into your glass.' : `${missed ? `You were going for ${aim.name}. ` : ''}${warning(o.items, o.ginger)}`,
    making: `${MAKER} is making it right now. Stay where you are.`,
    missing: `No ${list(o.missing)}, no juice. It’s your drink, so it’s your grocery order.`,
    bought: `Your order starts again when ${MAKER} restocks the fridge. You don’t need to press anything.`,
  }[o.status];
  return (
    <section className="track">
      {old ? (
        <div className="old">
          <h1>Did you get your {o.name}?</h1>
          <p>You ordered it on {dateLabel(s, o.day, { weekday: 'long' })} and nobody closed it.</p>
          <button type="button" className="btn" onClick={() => go('settle', { got: true })}>Yes, I drank it</button>
          <button type="button" className="btn plain" onClick={() => go('settle', { got: false })}>No, start a new one</button>
          <p className="fine">Or leave it, and it stays on order.</p>
        </div>
      ) : null}
      {old ? <h2>{head}</h2> : <h1>{head}</h1>}
      <p role="status">{text}</p>
      {o.crushed && o.status === 'waiting' ? <Fell o={o} /> : null}
      {o.status === 'waiting' ? <p><b>It’s ordered. {MAKER} has the email.</b> There’s nothing else to press.</p> : null}
      <ol className={halted ? 'halted' : ''}>{STEPS.map((t, i) => <li key={t} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}><i />{i === 0 && halted ? 'Halted' : t}</li>)}</ol>
      <Glass items={o.items} size={150} fill={halted ? 0.12 : 1} extras={extrasOf(o)} />
      {o.status === 'waiting' && !o.crushed ? null : <h2>{o.name} <span>No. {o.no}</span></h2>}
      {o.crushed && o.status === 'waiting' ? null : <Recipe o={o} missing={halted ? o.missing : []} />}
      {o.status === 'missing' ? <><Shop ids={o.missing} /><button type="button" className="btn" onClick={() => go('bought')}>I bought them</button></> : null}
      {o.status !== 'making' && !old ? <button type="button" className="text" onClick={() => go('cancel')}>Pour it out and start over</button> : null}
    </section>
  );
}
