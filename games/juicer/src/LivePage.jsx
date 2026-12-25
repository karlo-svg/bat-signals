// The finished gift: one person, one page. The drinker gets the juice page; the maker gets the juice desk and a copy of the emails.
import { useEffect, useRef, useState } from 'react';
import Drinker from './Drinker.jsx';
import Maker from './Maker.jsx';
import Ribbon from './Ribbon.jsx';
import { useRelay } from './relay.js';
import { bring } from './bring.js';

export default function Live({ boot }) {
  const who = boot.role === 'recipient' ? 'drinker' : 'maker', [s, go, trouble] = useRelay(boot, who);
  const [tab, setTab] = useState(who === 'maker' ? 'desk' : 'juice'), [open, setOpen] = useState(null), view = useRef(null);
  const turn = (t) => { setTab(t); setOpen(null); };
  useEffect(() => { view.current?.scrollTo(0, 0); }, [tab, open, s.order?.no, s.order?.status, !!s.play]);
  const show = (n) => { turn(n.tab); if (n.mail) setOpen(n.mail); else setTimeout(() => bring(view.current, n.at), 80); };
  const unread = s.mail.maker.filter((m) => !m.read).length, all = { s, go, tab, setTab: turn, open, setOpen };
  return (
    <main className="live">
      <Ribbon s={s} go={go} who={who} show={show} hide={who === 'drinker' && !!s.play} />
      {trouble ? <p className="trouble" role="alert">{trouble}</p> : null}
      <div className="view" ref={view} tabIndex={0} role="region" aria-label={who === 'maker' ? 'Juice desk' : 'JuiceTracker'}>{who === 'maker' ? <Maker {...all} /> : <Drinker {...all} />}</div>
      {who === 'maker' ? <nav aria-label="Pages">{[['desk', 'Juice desk'], ['mail', 'Email']].map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => turn(id)}>{label}{id === 'mail' && unread ? <em aria-label={`${unread} new`}>{unread}</em> : null}</button>)}</nav> : null}
    </main>
  );
}
