import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FAMILIES } from './families.js';
import { PHASE, newGame, place, check, accuse, verdict, isLocked, PIECES, hintOrder, takeHint, nextAct, cousins, togglePick, testFamily, score, sadBeat } from './game.js';
import Picture from './pictures.jsx';
import Typed, { Named, plain } from './Typed.jsx';

const MARK = { 3: ['right', 'right square'], 1: ['half', 'right row'], 2: ['half', 'right column'], 0: ['miss', 'wrong row and column'] };
const ARROW = { 1: '↔', 2: '↕' };

// What the guide says during the first case. It teaches the method and never names a topic:
// working out what the rows and columns are is the game.
function coachLine(g) {
  const kid = FAMILIES[g.ci].words[FAMILIES[g.ci].imp];
  if (g.phase === PHASE.SORT) {
    if (g.checks) return 'Green is home. Yellow wiggles side to side: right row, so slide it along. Orange bobs up and down: right column, so move it up or down. Grey is wrong both ways. A tile you move turns dashed until you check again.';
    if (g.bank.length === 6) return 'Three words are already home. Every row has a hidden topic and every column has a hidden twist. Nobody tells you what they are. Drag a word in and start guessing.';
    if (g.bank.length) return 'Keep going. Fill every square, then press Check. A wrong guess costs little and tells you a lot.';
    return 'Every square is full. Press Check and see what comes back.';
  }
  if (g.phase === PHASE.ACCUSE) return 'Now the parents are showing. Every kid takes one thing from its row and one from its column. But one kid only SOUNDS like its column. Say them out loud, then tap the fake. Stuck? Lift a piece of the picture.';
  if (g.phase === PHASE.TEST) return [
    'Caught. The column steps forward with all three of its kids. Time for a test.',
    `The results are back. ${kid} got nothing from this father. It only sounds like it belongs. Remember that: the fake always comes down to the word itself and how it sounds.`,
    `So who is ${kid}’s real family? Three of these nine samples are its true siblings. Pick the three and send them to the lab.`,
  ][g.act];
  return 'That is the whole game. One new case a day. Play most days for a week and something good happens.';
}

// Shown with the guide's first line: the kinds of row and column there are, with made-up examples.
// None of these words or topics is in a real case, and the sneakier column kinds are left for her to find.
function FieldGuide() {
  return (
    <div className="guidebook">
      <p><i className="kind row">Rows →</i> A plain topic. For example <strong>Metals</strong>, <strong>Chocolate bars</strong> or <strong>Cartoon dogs</strong>.</p>
      <p><i className="kind col">Columns ↓</i> A second life the words share. For example <strong>Planets</strong>: MERCURY from the metals, MARS from the chocolate bars, PLUTO from the cartoon dogs.</p>
      <p>Other columns you may meet: <strong>also a sport</strong>, <strong>found at a wedding</strong>, <strong>things that ring</strong>. Some columns are sneakier than that. Those you get to catch yourself.</p>
    </div>
  );
}

// One case, from loose words to closed. coach turns on the guided first-case captions.
// onClosed is called once with the score when the case is solved.
export default function Game({ ci, coach, onClosed, saved, onState, children }) {
  const [g, setG] = useState(() => (saved && saved.ci === ci && saved.phase !== PHASE.CLOSED ? saved : newGame(ci)));
  useEffect(() => { if (onState) onState(g); }, [g]);
  const [showHelp, setShowHelp] = useState(false);
  const fam = FAMILIES[g.ci];
  const dragging = useRef(false);
  const told = useRef(false);

  useEffect(() => {
    if (g.phase !== PHASE.CLOSED || told.current) return;
    told.current = true;
    onClosed && onClosed({ ci: g.ci, ...score(g), scandal: verdict(g), sad: sadBeat(g) });   // names stay wrapped; the front page draws them as tags
  }, [g.phase]);

  // ----- moves -----
  const tapSquare = (i) => {
    if (dragging.current) return;
    if (g.phase === PHASE.ACCUSE) return setG(accuse(g, i));
    if (g.phase !== PHASE.SORT) return;
    setShowHelp(false);
    if (g.sel) return setG(g.sel.c === i ? { ...g, sel: null } : place(g, g.sel, i));
    if (g.at[i] === null) return setG({ ...g, say: 'Pick a word from the bank first, then tap this square.' });
    if (isLocked(g, i)) return setG({ ...g, say: `${fam.words[g.at[i]]} is already right. It stays put.` });
    setG({ ...g, sel: { c: i }, say: 'Now tap the square it should move to, or the bank to take it out.' });
  };
  const tapWord = (w) => {
    if (dragging.current || g.phase !== PHASE.SORT) return;
    setShowHelp(false);
    if (g.sel && g.sel.c !== undefined) return setG(place(g, { w }, g.sel.c));
    const same = g.sel && g.sel.w === w;
    setG({ ...g, sel: same ? null : { w }, say: same ? null : `Now tap a square for ${fam.words[w]}.` });
  };
  const dropAt = (from, x, y) => {
    const hit = document.elementsFromPoint(x, y).find((el) => el.dataset && el.dataset.drop !== undefined);
    setShowHelp(false);
    if (hit) setG(place(g, from, hit.dataset.drop === 'bank' ? 'bank' : Number(hit.dataset.drop)));
  };

  // One word chip. The same component draws a word in the bank and on the board, so Motion can
  // glide it between the two (layoutId).
  const renderWord = (w, from, cell) => {
    const word = fam.words[w];
    const mark = cell === undefined ? undefined : fam.given.includes(cell) ? (g.phase ? 3 : undefined) : g.phase ? 3 : g.marks[cell];
    const given = cell !== undefined && fam.given.includes(cell);
    const movable = g.phase === PHASE.SORT && !(cell !== undefined && isLocked(g, cell));
    const selected = g.sel && (from.w !== undefined ? g.sel.w === w : g.sel.c === cell);
    const impostor = g.phase >= PHASE.TEST && w === fam.imp;
    const was = g.phase === PHASE.SORT && cell !== undefined && mark === undefined && !given ? g.was[w] : undefined;
    const cls = ['word', word.length > 7 && 'long', given && mark === undefined && 'given', mark !== undefined && MARK[mark][0], mark === 1 && 'slide', mark === 2 && 'lift', was !== undefined && 'moved', was !== undefined && 'was' + was,
      selected && 'sel', impostor && 'impostor', g.phase === PHASE.ACCUSE && 'suspect'].filter(Boolean).join(' ');
    const where = cell === undefined ? 'In the bank: ' : `Row ${Math.floor(cell / 3) + 1}, column ${(cell % 3) + 1}: `;
    const note = impostor ? ', the impostor' : mark !== undefined ? ', ' + MARK[mark][1] : given ? ', placed for you' : was !== undefined ? `, moved since the last check, it was ${MARK[was][1]}` : '';
    return (
      <motion.button
        key={w} type="button" layoutId={`${g.ci}-${w}`} className={cls}
        aria-label={where + word + note} aria-pressed={selected ? 'true' : 'false'}
        drag={movable} dragSnapToOrigin dragElastic={1} whileDrag={{ scale: 1.08, rotate: -3, zIndex: 20, boxShadow: '0 14px 28px rgba(42,26,18,.3)' }}
        onDragStart={() => { dragging.current = true; }}
        onDragEnd={(e) => { dropAt(from, e.clientX, e.clientY); setTimeout(() => { dragging.current = false; }, 0); }}
        onClick={() => (cell === undefined ? tapWord(w) : tapSquare(cell))}
        animate={g.shake === cell + ':' + g.misses ? { x: [0, -7, 7, -4, 4, 0], y: 0 } : mark === 1 ? { x: [0, -6, 6, -6, 6, 0], y: 0 } : mark === 2 ? { y: [0, -6, 6, -6, 6, 0], x: 0 } : { x: 0, y: 0 }}
        transition={mark === 1 || mark === 2 ? { duration: 0.7, repeat: Infinity, repeatDelay: 1.6, layout: { type: 'spring', stiffness: 500, damping: 34 } } : { type: 'spring', stiffness: 500, damping: 34 }}
      >
        <span className="w">{word}</span>
        {mark === 1 || mark === 2 ? <span className="hint"><b aria-hidden="true">{ARROW[mark]}</b> {MARK[mark][1]}</span> : null}
        {mark === 0 ? <span className="hint">neither</span> : null}
        {was !== undefined ? <span className="hint">moved</span> : null}
      </motion.button>
    );
  };

  const open = g.phase >= PHASE.ACCUSE;
  const renderParent = (text, kind, n) => (
    <div key={kind + n} style={{ '--d': (0.5 + n * 0.45 + (kind === 'col' ? 1.5 : 0)) + 's' }} className={`parent ${kind}` + (open ? ' open' : '') + (kind === 'col' && g.phase >= PHASE.TEST && n === fam.imp % 3 ? ' jilted' : '')}
      aria-label={`${kind === 'row' ? 'Row' : 'Column'} ${n + 1}: ${open ? text : 'hidden'}${kind === 'col' && g.phase >= PHASE.TEST && n === fam.imp % 3 ? ', not the father' : ''}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={open ? text : '?'} className={open ? '' : 'q'} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }}
          exit={{ rotateX: -90, opacity: 0 }} transition={{ duration: 0.22, delay: open ? 0.25 + n * 0.14 + (kind === 'row' ? 0.42 : 0) : 0 }}>
          {open ? text : '?'}
        </motion.span>
      </AnimatePresence>
    </div>
  );

  const real = fam.lanes.findIndex((l) => l.real);
  const dadCol = fam.imp % 3, dad = fam.cols[dadCol];
  // While the ending plays, the accused column leaves the board and stands in the line-up.
  const out = (i) => g.phase === PHASE.TEST && i % 3 === dadCol;
  const order = hintOrder(g.ci);
  const kid = fam.words[fam.imp];

  return (
    <>
      {coach ? (
        <motion.div className="coach" key={coachLine(g)} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
          <p><b>Guided case</b> <Typed text={coachLine(g)} /></p>
          {g.phase === PHASE.SORT && !g.checks && g.bank.length === 6 ? <FieldGuide /> : null}
        </motion.div>
      ) : null}
      {showHelp && g.phase === PHASE.SORT ? (
        <section className="help" aria-label="How to play">
          <ol>
            <li>Each <b>row</b> shares a topic. Each <b>column</b> shares a second meaning or a pun.</li>
            <li>Drag each word into the square where its row and column meet. Or tap a word, then a square.</li>
            <li>Press <b>Check</b>. Guessing is allowed. Yellow tiles wiggle the way they need to move.</li>
            <li>Then find the one kid who only <b>sounds</b> like its column, and its real family.</li>
          </ol>
          <button type="button" className="link" onClick={() => setShowHelp(false)}>Got it</button>
        </section>
      ) : null}

      <div className="play">
      <div className="left">
      {open ? <p className="legend"><i className="kind row">Rows →</i> share a topic <i className="kind col">Columns ↓</i> share a twist</p> : null}
      <div className={'board' + (open ? ' open' : '')} role="group" aria-label="Word square">
        <div />
        {fam.cols.map((c, n) => renderParent(c, 'col', n))}
        {g.at.map((w, i) => (
          <FragmentRow key={i} i={i} label={i % 3 === 0 ? renderParent(fam.rows[i / 3], 'row', i / 3) : null}>
            <div className={'square' + (w === null ? ' empty' : '') + (out(i) ? ' ghost' : '')} data-drop={i} onClick={w === null ? () => tapSquare(i) : undefined}
              role={w === null ? 'button' : undefined} tabIndex={w === null && g.phase === PHASE.SORT ? 0 : undefined}
              aria-label={w === null ? `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: empty square` : undefined}
              onKeyDown={w === null ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapSquare(i); } } : undefined}>
              {w !== null && !out(i) ? renderWord(w, { c: i }, i) : null}
            </div>
          </FragmentRow>
        ))}
      </div>

      </div>
      <div className="right">
      {g.phase === PHASE.SORT ? (
        <div className="bank" data-drop="bank" role="group" aria-label="Word bank"
          onClick={() => { if (!dragging.current && g.sel && g.sel.c !== undefined) setG(place(g, g.sel, 'bank')); }}>
          {g.bank.length ? g.bank.map((w) => renderWord(w, { w })) : <span className="bankdone">Word bank empty. Drag a word back here to take it out.</span>}
        </div>
      ) : null}

      <p className={'status' + (g.phase === PHASE.CLOSED ? ' sr' : '')} role="status" aria-live="polite" aria-atomic="true">
        {g.phase === PHASE.CLOSED ? `${fam.lanes[real].why} ${plain(verdict(g))} ${plain(sadBeat(g))}` : <Typed text={g.say || (g.phase === PHASE.SORT ? 'Drag a word into a square, or tap a word and then a square.' : '')} />}
      </p>

      {g.phase === PHASE.SORT ? (
        <div className="actions">
          <button type="button" className="btn" onClick={() => setG(check(g))}>Check</button>
          <button type="button" className="btn quiet" onClick={() => setG({ ...newGame(g.ci), checks: g.checks })}>Start over</button>
          {!showHelp ? <button type="button" className="link" onClick={() => setShowHelp(true)}>How to play</button> : null}
        </div>
      ) : null}

      {g.phase === PHASE.ACCUSE ? (
        <section className="hints" aria-labelledby="hint-h">
          <h2 id="hint-h">Stuck? Lift a piece</h2>
          <div className="picture">
            <Picture id={fam.id} label={g.hints >= PIECES ? `Picture hint. ${fam.hint[0]}. ${fam.hint[1]}.` : `Picture hint, ${g.hints} of ${PIECES} pieces lifted`} />
            <AnimatePresence>
              {order.map((cell, n) => (n >= g.hints ? (
                <motion.i key={cell} className={'cover c' + cell} aria-hidden="true"
                  exit={{ y: -40, rotate: cell % 2 ? 14 : -14, opacity: 0 }} transition={{ duration: 0.45 }} />
              ) : null))}
            </AnimatePresence>
          </div>
          {g.hints < PIECES
            ? <button type="button" className="btn quiet" onClick={() => setG(takeHint(g))}>Lift a piece (costs 5 points)</button>
            : <p className="soft">The whole picture is showing.</p>}
        </section>
      ) : null}

      {/* ----- the ending, act 1 and 2: the column steps out, then the DNA result ----- */}
      {g.phase === PHASE.TEST && g.act < 2 ? (
        <section className="lineup" aria-labelledby="line-h">
          <p className="step">Paternity test</p>
          <h2 id="line-h"><i className="kind col big">{dad}</i><Typed key={g.act} text={g.act === 0 ? ', step forward' : ', you are not the father'} /></h2>
          <div className="gel" role="img" aria-label={g.act === 0 ? `${dad} and its three kids, waiting for the test` : `Test result: ${[0, 1, 2].map((r) => fam.words[r * 3 + dadCol]).filter((w) => w !== kid).join(' and ')} each match ${dad}. ${kid} matches nothing.`}>
            <div className="lane dadlane">
              <span className="tag2"><small>Column ↓</small>{dad}</span>
              <Bands set={0} show={g.act === 1} />
              <span className="pct">{g.act === 1 ? 'father' : ''}</span>
            </div>
            {[0, 1, 2].map((r) => {
              const w = r * 3 + dadCol, fake = w === fam.imp, set = fake ? 3 : r < Math.floor(fam.imp / 3) || Math.floor(fam.imp / 3) === 0 && r === 1 ? 1 : 2;
              return (
                <div key={w} className={'lane' + (fake && g.act === 1 ? ' fake' : '')}>
                  <motion.span layoutId={`${g.ci}-${w}`} className={'word lined ' + (fake ? 'impostor' : 'right') + (fam.words[w].length > 7 ? ' long' : '')}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}><span className="w">{fam.words[w]}</span></motion.span>
                  <Bands set={set} show={g.act === 1} match={!fake} />
                  <span className="pct">{g.act === 1 ? (fake ? '0% match' : '50% match') : ''}</span>
                </div>
              );
            })}
          </div>
          {g.act === 1 ? (
            <>
              <motion.div className="stamp" aria-hidden="true" initial={{ scale: 2.6, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 1.1 }}>Not the father</motion.div>
              <p className="why"><Typed text={fam.not} /></p>
            </>
          ) : <p>All three kids claim <i className="kind col">{dad}</i> as their father. One of them is lying.</p>}
          <div className="actions">
            <button type="button" className="btn" onClick={() => setG(nextAct(g))}>{g.act === 0 ? 'Run the paternity test' : `Find ${kid}’s real family`}</button>
          </div>
        </section>
      ) : null}

      {/* ----- act 3: the sibling hunt, dressed as a mail-in DNA kit ----- */}
      {g.phase === PHASE.TEST && g.act === 2 ? (
        <section className="kit" aria-labelledby="kit-h">
          <p className="step">KinKit · sibling finder</p>
          <h2 id="kit-h">Who are {kid}’s real siblings?</h2>
          <p>{kid} gets <i className="kind row">{fam.rows[Math.floor(fam.imp / 3)]}</i> from its row. It got something else from its real father, and so did three of these nine. Put three samples in the tray.</p>
          <div className="tray" aria-label="Sample tray">
            <span className="tube ref">{kid}</span>
            <span className="plus" aria-hidden="true">+</span>
            {[0, 1, 2].map((n) => <span key={n} className={'tube slot' + (g.pick[n] ? ' full' : '')}>{g.pick[n] || 'sample'}</span>)}
          </div>
          {g.last !== null && !g.pick.length ? (
            <p className="meter" aria-hidden="true">Last result {[0, 1, 2].map((n) => <i key={n} className={n < g.last ? 'hit' : ''} />)} {g.last} of 3 matched</p>
          ) : null}
          <div className="cousins" role="group" aria-label={`Pick three samples that belong with ${kid}`}>
            {cousins(g.ci).map((w) => {
              const lane = fam.lanes.findIndex((l) => l.words.includes(w)), gone = g.tried.includes(lane), on = g.pick.includes(w);
              return (
                <button type="button" key={w} className={'cousin' + (on ? ' on' : '') + (gone ? ' out' : '')} aria-pressed={on ? 'true' : 'false'}
                  disabled={gone} onClick={() => setG(togglePick(g, w))}>
                  <span>{w}</span>{gone ? <small>{fam.lanes[lane].label}</small> : null}
                </button>
              );
            })}
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setG(testFamily(g))}>Send to the lab ({g.pick.length} of 3)</button>
          </div>
        </section>
      ) : null}

      {g.phase === PHASE.CLOSED ? (
        <motion.section className="verdict" aria-labelledby="closed-h" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <motion.div className="stamp closedstamp" aria-hidden="true" initial={{ scale: 2.6, rotate: 12, opacity: 0 }} animate={{ scale: 1, rotate: 3, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.3 }}>Case closed</motion.div>
          <h2 id="closed-h">100% match: {kid}’s real family</h2>
          <div className="lanes">
            {fam.lanes.map((lane, k) => (
              <div key={k} className={'lane' + (k === real ? ' won' : ' out')}>
                <span className="sibs">{lane.words.map((w) => <span key={w}>{w}</span>)}{k === real ? <span className="kid">{kid}</span> : null}</span>
                <span className="lanelabel">{lane.label}</span>
              </div>
            ))}
          </div>
          {fam.lanes[real].callback ? <p className="callback">Callback to Case {fam.lanes[real].callback}</p> : null}
          <p className="why">{fam.lanes[real].why}</p>
          <p className="scandal"><Named text={verdict(g)} /></p>
          <motion.p className="sad" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 0.8 }}><Named text={sadBeat(g)} /></motion.p>
          <table className="scorecard">
            <caption>Score</caption>
            <tbody>
              {score(g).lines.filter((l, n) => !n || l[1]).map((l) => <tr key={l[0]}><th scope="row">{l[0]}</th><td>{l[1] > 0 ? l[1] : `−${-l[1]}`}</td></tr>)}
              <tr className="total"><th scope="row">{score(g).rank}</th><td>{score(g).total}</td></tr>
            </tbody>
          </table>
          {children}
        </motion.section>
      ) : null}
      </div>
      </div>
    </>
  );
}

// Puts the row's parent label in front of the first square of each row.
function FragmentRow({ i, label, children }) {
  return <>{i % 3 === 0 ? label : null}{children}</>;
}

// One lane of the test: five bands. The father's lane is set 0. A true child (sets 1 and 2) shares three
// of the father's bands. The impostor (set 3) shares none.
const BANDS = [[8, 24, 42, 60, 82], [8, 42, 82, 33, 70], [24, 60, 82, 15, 50], [16, 34, 51, 71, 91]];
function Bands({ set, show, match }) {
  return (
    <span className="bands" aria-hidden="true">
      {show ? BANDS[set].map((y, n) => (
        <motion.i key={n} className={set && match && BANDS[0].includes(y) ? 'shared' : ''} style={{ top: y + '%' }}
          initial={{ opacity: 0, scaleX: 0.2 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: 0.15 + n * 0.12 + set * 0.1, duration: 0.25 }} />
      )) : null}
    </span>
  );
}
