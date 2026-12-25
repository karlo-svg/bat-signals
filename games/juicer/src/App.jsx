// The walk-through: two phones, one shared state, a line that says whose move it is, and controls to skip ahead.
import { useEffect, useRef, useState } from 'react';
import Drinker from './Drinker.jsx';
import Maker from './Maker.jsx';
import Ribbon from './Ribbon.jsx';
import { useWalk } from './store.js';
import { dateLabel, stats, whoseMove } from './orders.js';
import { nameGlass } from './house.js';
import { bring } from './bring.js';
import { DRINKER, MAKER } from './people.js';

const TABS = { drinker: [['shelf', 'Button'], ['mail', 'Email'], ['juice', 'Juice']], maker: [['mail', 'Email'], ['desk', 'Juice desk']] };

export default function App() {
  const NAME = { drinker: DRINKER, maker: MAKER };
  const [s, go] = useWalk();
  const [who, setWho] = useState('drinker');
  const [tab, setTabs] = useState({ drinker: s.play ? 'juice' : 'shelf', maker: 'desk' });
  const [open, setOpens] = useState({ drinker: null, maker: null });
  const [sheet, setSheet] = useState(false), [note, setNote] = useState('');
  const move = whoseMove(s), unread = (w) => s.mail[w].filter((m) => !m.read).length;
  const scroll = { drinker: useRef(null), maker: useRef(null) };
  const setTab = (w) => (t) => { setTabs((x) => ({ ...x, [w]: t })); setOpens((x) => ({ ...x, [w]: null })); };
  const jump = () => {
    setWho(move.who); setTab(move.who)(move.tab);
    if (move.tab === 'mail') { const m = s.mail[move.who][0]; if (m) setOpens((x) => ({ ...x, [move.who]: m.id })); }
  };
  // From the ribbon: open the right page, bring the thing itself into view and ring it for a moment.
  const show = (w) => (n) => {
    setTab(w)(n.tab);
    if (n.mail) { setOpens((x) => ({ ...x, [w]: n.mail })); return; }
    setTimeout(() => bring(scroll[w].current, n.at), 80);
  };
  // A new screen starts at its top.
  useEffect(() => { scroll.drinker.current?.scrollTo(0, 0); }, [tab.drinker, open.drinker, s.order?.no, s.order?.status, !!s.play]);
  useEffect(() => { scroll.maker.current?.scrollTo(0, 0); }, [tab.maker, open.maker, s.order?.status]);

  const fill = () => {
    const have = ['beet', 'apple', 'carrot', 'pomegranate', 'celery'].filter((k) => s.fridge.includes(k)), pool = have.length ? have : ['apple'];
    const items = {}; for (let i = 0; i < 5; i++) { const k = pool[Math.floor(Math.random() ** 1.6 * pool.length)]; items[k] = (items[k] || 0) + 1; }
    go('press'); go('order', { name: nameGlass(items), items }); setTab('drinker')('juice'); setWho('drinker'); setNote('Filled a glass at random. That is an order.');
  };
  const st = stats(s), madeToday = s.ledger.filter((e) => e.day === s.day).length;

  const phone = (w) => (
    <section className={'phone' + (who === w ? ' on' : '')} aria-label={`${NAME[w]}’s phone`} key={w}>
      <h2 className="owner">{NAME[w]}’s phone</h2>
      <Ribbon s={s} go={go} who={w} show={show(w)} hide={w === 'drinker' && !!s.play && tab.drinker === 'juice'} />
      <div className="view" ref={scroll[w]} tabIndex={0} role="region" aria-label={`${NAME[w]}’s screen`}>
        {w === 'drinker' ? <Drinker {...{ s, go }} tab={tab.drinker} setTab={setTab('drinker')} open={open.drinker} setOpen={(id) => setOpens((x) => ({ ...x, drinker: id }))} />
          : <Maker {...{ s, go }} tab={tab.maker} setTab={setTab('maker')} open={open.maker} setOpen={(id) => setOpens((x) => ({ ...x, maker: id }))} />}
      </div>
      <nav aria-label={`${NAME[w]}’s tabs`}>{TABS[w].map(([id, label]) => <button key={id} type="button" aria-current={tab[w] === id ? 'page' : undefined} onClick={() => setTab(w)(id)}>{label}{id === 'mail' && unread(w) ? <em aria-label={`${unread(w)} new`}>{unread(w)}</em> : null}</button>)}</nav>
    </section>
  );

  return (
    <main>
      <header className="guide">
        <p aria-live="polite"><b>Next:</b> {NAME[move.who]} {move.text}.</p>
        <button type="button" onClick={jump}>Go there</button>
        <button type="button" aria-expanded={sheet} aria-controls="controls" onClick={() => setSheet(!sheet)}>Skip</button>
      </header>
      {sheet ? (
        <aside id="controls" className="controls" aria-label="Mockup controls">
          <p><b>Mockup controls, not part of the gift.</b> It is {dateLabel(s, s.day)}. {madeToday ? `${madeToday} ${madeToday === 1 ? 'juice' : 'juices'} counted today.` : 'No juice counted today yet.'} Streak: {st.streak}.</p>
          <div>
            <button type="button" disabled={!!s.order} onClick={fill}>Fill the glass for me</button>
            <button type="button" onClick={() => { go('nextDay'); setNote([madeToday || s.order?.status === 'making' ? 'New day. Yesterday counted.' : 'New day. Yesterday had no juice, so the streak is broken.', s.order?.status === 'making' ? 'The juice in progress counts as delivered.' : s.order ? 'The old order is still open, and The drinker’s Juice page asks about it.'.replace('The drinker', DRINKER) : '', s.play ? 'The half-filled glass was poured out.' : ''].filter(Boolean).join(' ')); }}>Go to tomorrow</button>
            <button type="button" onClick={() => { go('reset'); setTabs({ drinker: 'shelf', maker: 'desk' }); setOpens({ drinker: null, maker: null }); setWho('drinker'); setNote('Back to the beginning.'); }}>Start over</button>
          </div>
          <p role="status">{note}</p>
        </aside>
      ) : null}
      <div className="switch" role="group" aria-label="Whose phone">{['drinker', 'maker'].map((w) => <button key={w} type="button" aria-pressed={who === w} onClick={() => setWho(w)}>{NAME[w]}’s phone{unread(w) ? <em aria-label={`${unread(w)} new emails`}>{unread(w)}</em> : null}</button>)}</div>
      <div className="phones">{phone('drinker')}{phone('maker')}</div>
    </main>
  );
}
