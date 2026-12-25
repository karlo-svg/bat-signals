// The game screen: the canvas, what is in the glass so far, and what happens when it goes wrong or fills up.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Press } from './press.js';
import { FRUIT, ODD } from './fruit.js';
import { MENU, POURS, recipe, amount } from './house.js';
import { DRINKER } from './people.js';

export const count = (poured) => poured.reduce((a, k) => ({ ...a, [k]: (a[k] || 0) + 1 }), {});

export default function Game({ play, hasGinger, onChange, onFull, onQuit }) {
  const canvas = useRef(null);
  const [round, setRound] = useState(0), [ruined, setRuined] = useState(null), [tip, setTip] = useState(null);
  // One instruction at a time, popping in beside the glass and out again. A sticky one waits for him.
  const timer = useRef(0), nth = useRef(0);
  const setSay = (text, sticky) => { clearTimeout(timer.current); setTip({ id: ++nth.current, text }); if (!sticky) timer.current = setTimeout(() => setTip(null), 2400 + text.length * 40); };
  const live = useRef(play); live.current = play;
  const again = useRef(null), goal = play.goal || POURS, aim = MENU.find((m) => m.id === play.aim);

  useEffect(() => {
    if (live.current.crushed || live.current.poured.length >= goal) { onFull(live.current); return undefined; } // reloaded just as it filled up
    let drops = 0; setSay('Slide anywhere to aim. Let go or swipe down to drop.', true);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const g = new Press(canvas.current, {
      crate: live.current.crate, poured: live.current.poured, ginger: live.current.ginger, goal, hasGinger, calm,
      on: {
        say: (text) => setSay(text),
        drop: () => { if (++drops === 1) setSay('Two of a kind merge. Two merges make it ripe.'); },
        pour: (kind, poured) => { onChange({ ...live.current, poured }); setSay(`${FRUIT[kind].label} in the glass. ${poured.length === 1 ? 'Two in one swipe lifts the press.' : `${goal - poured.length} to go.`}`); },
        spill: (kind, lost, poured) => { const what = ODD[kind]?.it || `the ${FRUIT[kind].label.toLowerCase()}`; if (lost) onChange({ ...live.current, poured }); setSay(lost ? `You sliced ${what}. The last pour went down the sink.` : `You sliced ${what}. The press dropped.`); },
        ginger: () => { onChange({ ...live.current, ginger: true }); setSay('A little ginger. One more ruins the glass.'); },
        ruin: (why) => { setTip(null); setRuined(why); onChange({ ...live.current, poured: [], ginger: false }); },
        crush: (poured, sliced, extras) => { live.current = { ...live.current, poured, crushed: true, sliced, extras }; onChange(live.current); setSay('Womp womp. The press won. It all goes in the glass.', true); },
        full: () => onFull(live.current),
      },
    });
    canvas.current.press = g; // the browser test plays through this
    return () => { g.destroy(); clearTimeout(timer.current); };
  }, [round]);
  useEffect(() => { if (ruined) again.current?.focus(); }, [ruined]);

  const items = count(play.poured), left = Math.max(0, goal - play.poured.length);
  const off = aim && Object.keys(items).some((k) => items[k] > (aim.items[k] || 0));
  const todo = aim && !off ? Object.keys(aim.items).filter((k) => aim.items[k] > (items[k] || 0)).map((k) => amount(k, aim.items[k] - (items[k] || 0))).join(', ') : '';
  const line = aim ? (off ? 'Off recipe. This is something new now.' : left ? `Still needs ${todo}` : 'Exactly right.')
    : play.poured.length ? recipe({ items, ginger: play.ginger }).join(', ') : 'Two of a kind merge. Two merges make it ripe.';
  return (
    <section className="game" aria-label="Fill the glass">
      <div className="gamebar">
        <p><b>{aim ? `${aim.name}, ` : ''}{left ? `${left} to go` : aim ? 'full' : 'Full'}</b><span>{line}</span></p>
        <button type="button" className="text" onClick={onQuit}>Quit</button>
      </div>
      <div className="table">
        <div className="stage">
        <canvas ref={canvas} tabIndex={0} role="application" aria-label="Fruit crate. Left and right arrows aim, space drops, Enter slices the ripest fruit, S scares a thief." />
        <div className="tip" role="status"><AnimatePresence mode="wait">{tip ? <motion.p key={tip.id} initial={{ opacity: 0, scale: 0.5, x: -30 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }} transition={{ type: 'spring', stiffness: 520, damping: 22 }}>{tip.text}</motion.p> : null}</AnimatePresence></div>
        </div>
        {ruined ? (
          <div className="ruined" role="alertdialog" aria-labelledby="ru-h" aria-describedby="ru-p">
            <h2 id="ru-h">{ruined === 'cayenne' ? 'You sliced the cayenne' : 'Too much ginger'}</h2>
            <p id="ru-p">{ruined === 'cayenne' ? `${DRINKER} hates spicy. The whole glass went down the sink.` : 'One is a treat. Two is a dare. The whole glass went down the sink.'}</p>
            <button type="button" className="btn" ref={again} onClick={() => { setRuined(null); setRound(round + 1); }}>Rinse and try again</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
