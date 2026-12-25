// The show before each case, played as a tiny melodrama: curtain up, the Rows and the Columns meet,
// the lights go down, eight kids arrive, a ninth tiptoes in wearing a disguise, and the lot gets
// shuffled like a street card trick. About fifteen seconds. It stops on its last card and waits for her:
// she can go to the case or watch it again. The button under the stage also takes her to the case at any moment.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const STEP = 64, HOME = 78;                       // grid pitch and where the first square sits, in px
const cell = (n) => ({ x: HOME + (n % 3) * STEP, y: HOME + Math.floor(n / 3) * STEP });
const SNEAK = 5;                                  // the square the latecomer takes
const SHUFFLES = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [4, 0, 1, 6, 8, 2, 3, 5, 7], [7, 3, 0, 5, 1, 8, 2, 6, 4], [2, 6, 5, 0, 7, 3, 8, 4, 1]];
const TICK = 700, END = 23;
// [tick it starts, the big line, the aside under it]
const LINES = [
  [0, 'Tonight, in the square', 'A tale of passion, puns and paperwork.'],
  [2, 'The Rows', 'Respectable. Organised. Home by nine.'],
  [4, 'The Columns', 'Mysterious. Full of double meanings.'],
  [6, 'Their eyes met across the grid', 'Somewhere, a saxophone.'],
  [8, 'One thing led to another', 'We will give them a moment.'],
  [11, 'Kids! Eight of them', 'Every one the image of its parents.'],
  [14, 'Wait. Count again', 'Nobody saw a thing.'],
  [17, 'Now watch closely', 'Round and round they go.'],
  [21, 'One of them is not the father’s', 'Find it.'],
];
const BITS = [[-70, -50], [-40, -80], [0, -90], [40, -80], [70, -50], [-80, 10], [80, 10], [-50, 60], [50, 60], [0, 80]];
const BIT_COLORS = ['#c2301c', '#f3c22f', '#2c7a4b', '#1b6670'];

export default function Ceremony({ onDone }) {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);              // bump to play it again from the top
  useEffect(() => { const id = setInterval(() => setT((n) => Math.min(END, n + 1)), TICK); return () => clearInterval(id); }, [run]);
  const over = t >= END;

  const rowsOn = t >= 2, colsOn = t >= 4, close = t >= 6 && t <= 10, hot = t >= 8 && t <= 10, dark = t >= 9 && t <= 10;
  const spot = SHUFFLES[t >= 20 ? 3 : t >= 19 ? 2 : t >= 18 ? 1 : 0];
  const [, big, aside] = LINES.filter((l) => t >= l[0]).pop();
  const spring = { type: 'spring', stiffness: 170, damping: 14 };

  return (
    <section className="ceremony" aria-label="Today’s case is being made">
      <p className="marquee" aria-hidden="true">★ The Pun-nett Square presents ★</p>
      <div key={run} className={'showbox' + (dark ? ' dark' : '')} aria-hidden="true">
        {[0, 1, 2].map((n) => (
          <motion.i key={'r' + n} className={'chip row' + (hot ? ' hot' : '')} initial={{ x: -70, y: HOME + n * STEP }}
            animate={{ x: !rowsOn ? -70 : close ? 40 : 6, y: HOME + n * STEP, rotate: hot ? [0, -9, 9, -9, 9, 0] : close ? 8 : 0, scale: hot ? 1.1 : 1 }}
            transition={hot ? { duration: 0.6, repeat: Infinity } : { ...spring, delay: rowsOn && !close ? n * 0.15 : 0 }}>R</motion.i>
        ))}
        {[0, 1, 2].map((n) => (
          <motion.i key={'c' + n} className={'chip col' + (hot ? ' hot' : '')} initial={{ x: HOME + n * STEP, y: -70 }}
            animate={{ x: HOME + n * STEP, y: !colsOn ? -70 : close ? 40 : 6, rotate: hot ? [0, 9, -9, 9, -9, 0] : close ? -8 : 0, scale: hot ? 1.1 : 1 }}
            transition={hot ? { duration: 0.6, repeat: Infinity } : { ...spring, delay: colsOn && !close ? n * 0.15 : 0 }}>C</motion.i>
        ))}
        {t >= 6 && t <= 10 ? [0, 1, 2, 3, 4].map((n) => (
          <motion.b key={'h' + n} className="heart" initial={{ x: 60 + n * 36, y: 150, opacity: 0, scale: 0.5 }}
            animate={{ y: [150, 20 + (n % 2) * 30], opacity: [0, 1, 0], scale: [0.5, 1.5] }} transition={{ duration: 1.6, repeat: Infinity, delay: n * 0.3 }}>♥</motion.b>
        )) : null}
        {dark ? (
          <motion.b className="sign" initial={{ y: -90, rotate: -8 }} animate={{ y: 96, rotate: [-8, 6, -3, 0] }} transition={{ type: 'spring', stiffness: 200, damping: 9 }}>Do not disturb</motion.b>
        ) : null}
        {t >= 11 && t <= 12 ? BITS.map(([dx, dy], n) => (
          <motion.b key={'b' + n} className="bit" style={{ background: BIT_COLORS[n % 4] }} initial={{ x: 136, y: 136, opacity: 1, scale: 0.4 }}
            animate={{ x: 136 + dx * 1.5, y: 136 + dy * 1.5, opacity: 0, scale: 1.2, rotate: 200 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
        )) : null}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
          const late = n === SNEAK, born = late ? t >= 14 : t >= 11, home = cell(spot[n]);
          const order = n > SNEAK ? n - 1 : n, masked = late && t < 17;
          if (!born) return null;
          return (
            <motion.i key={'k' + n} className={'kid' + (masked ? ' late' : '')}
              initial={late ? { x: 300, y: home.y, scale: 1, rotate: 0 } : { x: HOME + STEP, y: HOME + STEP, scale: 0, rotate: 0 }}
              animate={masked ? { x: [300, 250, 250, 200, 200, home.x], y: home.y, scale: 1, rotate: [0, -10, 0, 10, 0, 0] } : { x: home.x, y: home.y, scale: 1, rotate: 0 }}
              transition={masked ? { duration: 1.9, ease: 'easeInOut' } : t < 14 ? { type: 'spring', stiffness: 260, damping: 13, delay: order * 0.16 } : { type: 'spring', stiffness: 120, damping: 15 }}>
              {masked ? '🥸' : ''}
            </motion.i>
          );
        })}
        <motion.i className="curtain l" initial={{ x: 0 }} animate={{ x: t >= 1 ? '-96%' : 0 }} transition={{ duration: 0.9, ease: 'easeInOut' }} />
        <motion.i className="curtain r" initial={{ x: 0 }} animate={{ x: t >= 1 ? '96%' : 0 }} transition={{ duration: 0.9, ease: 'easeInOut' }} />
      </div>
      <div className="playbill" role="status" aria-live="polite">
        <motion.p className="big" key={big} initial={{ opacity: 0, y: 8, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}>{big}</motion.p>
        <p className="aside">{aside}</p>
      </div>
      <div className="actions center">
        <button type="button" className={'btn' + (over ? '' : ' quiet')} onClick={onDone}>{over ? 'Go to the case' : 'Skip to the case'}</button>
        {over ? <button type="button" className="btn quiet" onClick={() => { setT(0); setRun((n) => n + 1); }}>Watch it again</button> : null}
      </div>
    </section>
  );
}
