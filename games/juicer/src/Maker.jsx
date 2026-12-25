// The maker's phone: the inbox with the two answers, and the juice desk.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Fruit, Glass, Ledger, Mail, Recipe, extrasOf } from './parts.jsx';
import { STAPLES, nameOf } from './fruit.js';
import { MENU, needs } from './house.js';
import { canPlay, dateLabel, list, missingFor, stale, tooSpicy, vetoLeft, wishId } from './orders.js';
import { DRINKER } from './people.js';

export default function Maker({ s, go, tab, setTab, open, setOpen }) {
  const answers = <Answers key={s.order?.no + (s.order?.status || '')} s={s} go={go} />;
  return (
    <div className="screen maker" style={tab === 'mail' ? { '--ground': '#fff' } : undefined}>
      {tab === 'mail' ? <Mail s={s} go={go} who="maker" open={open} setOpen={setOpen} goTab={setTab} actions={() => answers} /> : (
        <>
          <Now s={s} go={go} answers={answers} />
          <Log s={s} go={go} />
          <Fridge s={s} go={go} />
          <Ledger s={s} maker onUnlog={(no) => go('unlog', no)} />
        </>
      )}
    </div>
  );
}

// The tick list of what this juice needs.
function Out({ s, go }) {
  const o = s.order, [out, setOut] = useState([]), [err, setErr] = useState(false), likely = missingFor(s, o);
  return (
    <motion.div className="outlist" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
      <fieldset aria-describedby={err ? 'out-e' : undefined}><legend>What are you out of?</legend>
        {err ? <p id="out-e" className="err" role="alert">Select what you are out of</p> : null}
        {needs(o).map((id) => <label key={id}><input type="checkbox" checked={out.includes(id)} onChange={() => { setErr(false); setOut(out.includes(id) ? out.filter((x) => x !== id) : [...out, id]); }} /><Fruit id={id} size={36} />{nameOf(id)}{likely.includes(id) ? <i>not marked in the fridge</i> : null}</label>)}
      </fieldset>
      <button type="button" className="btn" onClick={() => (out.length ? go('missing', out) : setErr(true))}>Send {DRINKER} shopping</button>
    </motion.div>
  );
}

// What the maker can do with an order. Every step can jump straight to made, because the juice often comes first.
function Answers({ s, go }) {
  const o = s.order, [asking, setAsking] = useState(false);
  if (!o) return null;
  const first = o.status === 'waiting';
  return (
    <div className="answers">
      <button type="button" className="btn" onClick={() => go(first ? 'start' : 'deliver')}>{first ? 'Juice in progress' : 'Delivered'}</button>
      <button type="button" className={first ? 'btn plain' : 'text'} aria-expanded={asking} onClick={() => setAsking(!asking)}>{first ? 'Missing ingredients' : 'Wait, something’s missing'}</button>
      <AnimatePresence initial={false}>{asking ? <Out s={s} go={go} /> : null}</AnimatePresence>
      {first ? <button type="button" className="text" onClick={() => go('deliver')}>I already made it</button> : null}
      {!first ? null : vetoLeft(s) ? <button type="button" className="text" onClick={() => go('veto')}>Use this month’s veto</button> : <p className="fine">Veto already used this month. You have to make it.</p>}
    </div>
  );
}

function Now({ s, go, answers }) {
  const o = s.order;
  if (!o) return <section className="now"><h1>No orders right now</h1><p>{s.play ? `${DRINKER} is filling a glass. You get an email when it’s full.` : `Enjoy it. When ${DRINKER} orders, you get an email and it shows up here.`}</p>
    {s.play ? null : canPlay(s) ? <p><b>{DRINKER} pressed the button and can play now.</b></p> : <button type="button" className="btn plain" onClick={() => go('press')}>Press the button for {DRINKER}</button>}</section>;
  const head = { waiting: `${DRINKER} wants juice`, making: 'You’re on juice duty', missing: `${DRINKER} is shopping`, bought: 'Groceries are coming' }[o.status];
  return (
    <section className="now">
      <h1>{head}</h1>
      {stale(s) ? <p>Ordered {dateLabel(s, o.day, { weekday: 'long' })}.</p> : null}
      <div className="ticket"><Glass items={o.items} size={92} extras={extrasOf(o)} /><div><h2>{o.name} <span>No. {o.no}</span></h2><Recipe o={o} missing={['missing', 'bought'].includes(o.status) ? o.missing : []} /></div></div>
      {['waiting', 'making'].includes(o.status) ? answers : (
        <>
          <p>{o.status === 'missing' ? `${DRINKER} has the list for ${list(o.missing)}. The order is frozen until you restock.` : `${DRINKER} bought the ${list(o.missing)}. Tap this once it’s all in the fridge and the order carries on.`}</p>
          <button type="button" className={o.status === 'missing' ? 'btn plain' : 'btn'} onClick={() => go('restock')}>{o.status === 'missing' ? 'Found some. Restocked' : 'Restocked'}</button>
          <button type="button" className="text" onClick={() => go('deliver')}>I already made it</button>
        </>
      )}
    </section>
  );
}

function Log({ s, go }) {
  const [msg, setMsg] = useState('');
  return (
    <section className="log">
      <h2>{s.order ? 'Made something else instead?' : 'Made one without being asked?'}</h2>
      <p>{s.order ? `Tap what you made. It closes the ${s.order.name} order.` : `It still counts. Tap what you made and ${DRINKER} has to sign for it.`}</p>
      <div className="ideas">{MENU.map((m) => <button key={m.id} type="button" onClick={() => { go('log', m.id); setMsg(`${m.name} is in the ledger.`); }}><Glass items={m.items} size={22} />{m.name}</button>)}</div>
      <p role="status">{msg}</p>
    </section>
  );
}

function Fridge({ s, go }) {
  const [text, setText] = useState(''), [msg, setMsg] = useState('');
  const wished = s.wishes.map((w) => w.id), all = [...new Set([...STAPLES, 'ginger', ...s.fridge, ...wished, ...(s.known || [])])];
  const add = (e) => {
    e.preventDefault(); const t = text.trim();
    if (!t) return setMsg('Type an ingredient first.');
    if (tooSpicy(t)) return setMsg(`No. ${DRINKER} hates spicy and you know it.`);
    const id = wishId(t), had = s.fridge.includes(id);
    go('stock', id); setMsg(`${nameOf(id)} is ${had ? 'already ' : ''}in. ${DRINKER} can put it in the crate.`); setText('');
  };
  return (
    <section className="fridge">
      <h2>What’s in the fridge</h2>
      <p>Tap to mark things in or out. {DRINKER} can only play with what’s in.</p>
      <form onSubmit={add}><label htmlFor="stock">Add something you bought</label><div><input id="stock" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" aria-describedby="stock-m" /><button className="small solid">Add</button></div><p id="stock-m" className="msg" role="status">{msg}</p></form>
      <div className="door">{all.map((id) => <button key={id} type="button" aria-pressed={s.fridge.includes(id)} onClick={() => go('fridge', id)}><Fruit id={id} size={46} /><b>{nameOf(id)}</b><span>{s.fridge.includes(id) ? 'In' : wished.includes(id) ? 'Out, wished for' : 'Out'}</span></button>)}</div>
    </section>
  );
}
