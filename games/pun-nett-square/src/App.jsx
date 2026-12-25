// What the player sees after opening the link from the email, full screen and nothing else.
// The tester panel (the dashed tab in the corner) is not part of the gift: it stands in for the
// real button, the email and the passing of days, so the whole week can be walked through on a phone.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { FAMILIES } from './families.js';
import Game from './Game.jsx';
import Ceremony from './Ceremony.jsx';
import { WEEK, fresh, press, solveToday, nextDay, redeem, tutorialDone, warmedUp, allPlayed, misses, shown } from './loop.js';
import { Named } from './Typed.jsx';
import { loadLocal, saveLocal, readSaved, writeSaved } from './store.js';

// Press and hold to confirm, so one stray tap cannot spend a week's reward. A gauge fills while she holds.
// Letting go early empties it. From a keyboard, Enter or Space confirms at once: holding a key is not a fair ask.
function Hold({ label, onDone, ms = 1400 }) {
  const [on, setOn] = useState(false);
  const [nudge, setNudge] = useState(false);
  const timer = useRef(null);
  const stop = () => { clearTimeout(timer.current); if (on) { setOn(false); setNudge(true); } };
  const start = () => { setOn(true); setNudge(false); timer.current = setTimeout(onDone, ms); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="holdwrap">
      <button type="button" className={'hold' + (on ? ' on' : '')} style={{ '--ms': ms + 'ms' }}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { if (e.detail === 0) onDone(); }}>
        <i aria-hidden="true" /><span>{label}</span>
      </button>
      <p className="fine center" role="status">{nudge ? 'Keep holding until the bar is full.' : 'Press and hold. Let go to cancel.'}</p>
    </div>
  );
}

const tidy = (s) => ({ ...s, stage: s.stage === 'reward' || s.stage === 'redeemed' ? s.stage : 'home' });
const auto = (s) => ({ ci: Math.max(s.next, 1), total: 84, rank: 'Sharp', scandal: 'Solved from the tester panel.', sad: '' });

// relay is set in the real gift (see store-relay.js). Without it the page keeps its own record and shows the tester panel.
export default function App({ relay = null }) {
  const [s, setS] = useState(() => tidy(relay ? { ...fresh(), ...relay.boot.state } : loadLocal(fresh)));
  const [trouble, setTrouble] = useState(false); // the last message to the relay did not get through
  const doneRedeem = useRef(false);              // she has tapped Done on the Redeemed screen
  const player = relay && relay.boot.people ? relay.boot.people.player : '';
  const [view, setView] = useState('home');     // home | show (the opening show) | play
  const [played, setPlayed] = useState(null);   // the day whose case was just finished on this screen, so its ending stays up
  const [round, setRound] = useState(0);        // bump to restart a game
  const [panel, setPanel] = useState(false);    // tester panel open
  const [mail, setMail] = useState(false);      // tester panel is showing the email she would get
  const [warmEnd, setWarmEnd] = useState(false); // the guided case just closed and its ending is still on screen
  const [pick, setPick] = useState(null);       // the reward she has chosen but not yet confirmed
  const now = useRef(s); now.current = s;
  const adopted = useRef(0), firstRun = useRef(true);

  const change = (fn) => setS((prev) => ({ ...fn(prev), at: Date.now() }));
  const show = (v) => { setView(v); window.scrollTo(0, 0); };

  // Tell the relay what she did. The same rule runs here first, so the screen never waits for the answer.
  const send = (type, data) => { if (relay) relay.act(type, data); };
  // The real gift: adopt the relay's record whenever it answers, and ask again when she comes back to the page
  // or while the page is waiting for a button press.
  useEffect(() => {
    if (!relay) return;
    relay.listen((server) => setS((prev) => {
      const next = { ...fresh(), ...server, free: prev.free };
      return { ...next, stage: next.stage === 'redeemed' && doneRedeem.current ? 'home' : next.stage === 'reward' || next.stage === 'redeemed' ? next.stage : 'home' };
    }), setTrouble);
    const ask = () => { if (document.visibilityState === 'visible') relay.refresh(); };
    const id = setInterval(() => { if (!now.current.pressed || now.current.today) ask(); }, 15000);
    document.addEventListener('visibilitychange', ask); window.addEventListener('focus', ask);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', ask); window.removeEventListener('focus', ask); };
  }, []);

  // Keep both copies up to date after every change.
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    if (relay) return;
    saveLocal(s);
    if (s.at !== adopted.current) writeSaved(s);
  }, [s]);
  // On opening, ask the saved record. Whichever copy changed last wins. Nothing is written before it answers.
  useEffect(() => {
    if (relay) return;
    let live = true;
    readSaved().then((r) => {
      if (!live || !r.found) return;
      const mine = now.current.at || 0, theirs = (r.state && r.state.at) || 0;
      if (theirs > mine) { adopted.current = theirs; setS(tidy({ ...fresh(), ...r.state })); }
      else if (mine > theirs) writeSaved(now.current);
    });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!panel) return;
    const esc = (e) => { if (e.key === 'Escape') setPanel(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [panel]);

  const caseNo = s.today ? s.today.ci : Math.max(s.next, 1);   // the guided case has no number; real cases count from 1
  const half = s.mid && s.mid.day === s.day && !s.today ? s.mid.g : null;
  const started = half && (half.checks > 0 || half.bank.length < 9 - FAMILIES[half.ci].given.length);
  const guiding = s.free === null && !s.today && (warmEnd || !tutorialDone(s));   // the warm-up is on screen
  const inGame = s.stage === 'home' && (s.free !== null || view !== 'home' || (s.today && played === s.day));

  const week = (
    <div className="week" role="img" aria-label={`This week: ${s.run.filter((d) => d === 'S').length} solved, ${misses(s)} missed, ${Math.max(0, WEEK - shown(s).length)} to go`}>
      {Array.from({ length: WEEK }, (_, n) => {
        const d = shown(s)[n];
        return <span key={n} className={'pip' + (d === 'S' ? ' s' : d === 'M' ? ' m' : '')}>{d === 'S' ? '✓' : d === 'M' ? 'oops' : n + 1}</span>;
      })}
    </div>
  );
  const replay = <button type="button" className="btn quiet" onClick={() => { setRound((r) => r + 1); change((p) => ({ ...p, free: 0 })); window.scrollTo(0, 0); }}>Replay the guided case</button>;
  const claim = <div className="actions center"><button type="button" className="btn" onClick={() => { change((p) => ({ ...p, stage: 'reward' })); send('claim'); show('home'); }}>Claim your reward</button></div>;

  // The email the real button would send right now.
  const letter = s.ready ? ['You kept a week going. Claim your reward', 'Seven days, and the square held. Something is waiting for you.', 'Claim it']
    : s.today ? [`Case ${caseNo} is already closed`, `One case a day. You scored ${s.today.total} today. A fresh one unlocks tomorrow.`, 'See today’s result']
    : allPlayed(s) ? ['No new case today', 'Every case so far is closed. More are being made.', 'Open the page']
    : tutorialDone(s) ? [`Case ${caseNo} is ready`, 'Nine words, two sets of parents, one kid who does not belong. Fresh off the press.', 'Open today’s puzzle']
    : ['Your first case is ready', 'A guide walks you through a warm-up first, then you get the real one.', 'Open today’s puzzle'];
  const openLink = () => {
    setPanel(false); setMail(false); setPlayed(null);
    change((p) => ({ ...p, free: null }));
    show(s.ready || s.today || allPlayed(s) ? 'home' : started ? 'play' : 'show');
  };
  const reset = (n) => { setPlayed(null); setMail(false); setWarmEnd(false); setPick(null); setRound((r) => r + 1); change(() => n); show('home'); };

  return (
    <>
    <main className={inGame ? 'in-game' : ''}>
      <header className={inGame ? 'small' : ''}>
        <h1><span>The</span> Pun<i>-</i>nett <span>Square</span></h1>
        {!inGame ? <p className="tag">A word square where some kids only <em>sound</em> like the family.</p> : null}
      </header>

      {/* ---------- the reward ---------- */}
      {s.stage === 'reward' ? (
        <section className="scene" aria-labelledby="r-h">
          <p className="step">A week of play</p>
          <h2 id="r-h">Pick your reward</h2>
          {week}
          <p>{s.points} points this week. You get one of these. Nothing is sent until you confirm.</p>
          <div className="tickets" role="group" aria-label="Rewards">
            <button type="button" className={'ticket' + (pick === 'game day' ? ' on' : '')} aria-pressed={pick === 'game day' ? 'true' : 'false'} onClick={() => setPick('game day')}>
              <b>A real game day</b><span>In person. Board games, snacks, no screens.</span>
            </button>
            <button type="button" className={'ticket' + (pick === 'next game' ? ' on' : '')} aria-pressed={pick === 'next game' ? 'true' : 'false'} onClick={() => setPick('next game')}>
              <b>The next game</b><span>A brand new puzzle after this one. It is still being built, so this tells the maker to hurry.</span>
            </button>
          </div>
          {pick ? <Hold key={pick} label={pick === 'game day' ? 'Hold to confirm: game day' : 'Hold to confirm: next game'} onDone={() => { doneRedeem.current = false; change((p) => redeem(p, pick)); send('redeem', { choice: pick }); setPick(null); }} />
            : <p className="fine center">Tap one to choose it. You can change your mind before you confirm.</p>}
        </section>
      ) : null}
      {s.stage === 'redeemed' ? (
        <section className="scene" aria-labelledby="d-h">
          <motion.div className="stamp" initial={{ scale: 2.4, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}>Redeemed</motion.div>
          <h2 id="d-h">{s.rewards[s.rewards.length - 1].choice === 'game day' ? 'One real game day, coming up' : 'The next game is on order'}</h2>
          <p>The signal has gone out. A new week starts with your next case.</p>
          <div className="actions center"><button type="button" className="btn" onClick={() => { doneRedeem.current = true; change((p) => ({ ...p, stage: 'home' })); show('home'); }}>Done</button></div>
        </section>
      ) : null}

      {/* ---------- the front page: what is waiting today ---------- */}
      {s.stage === 'home' && !inGame ? (
        <section className="scene" aria-labelledby="h-h">
          {s.ready ? (
            <>
              <p className="step">Seven days, and the square held</p>
              <h2 id="h-h">A reward is waiting</h2>
              {week}
              {claim}
            </>
          ) : s.today ? (
            <>
              <p className="step">Case {caseNo} · closed</p>
              <h2 id="h-h">{s.today.rank}: {s.today.total} points</h2>
              {week}
              <p className="scandal"><Named text={s.today.scandal} /></p>
              <p className="sad"><Named text={s.today.sad} /></p>
              <p>That is today’s case. Press the button tomorrow for a new one.</p>
              <div className="actions center">{replay}<button type="button" className="btn quiet" onClick={() => show('show')}>Watch the show again</button></div>
            </>
          ) : allPlayed(s) ? (
            <>
              <p className="step">All caught up</p>
              <h2 id="h-h">Every case so far is closed</h2>
              {s.run.length ? week : null}
              <p>More are being made. {s.run.length ? 'Your week is on hold, not lost: waiting days do not count against you. ' : ''}Press the button again soon.</p>
            </>
          ) : s.pressed ? (
            <>
              <p className="step">Fresh off the press</p>
              <h2 id="h-h">{tutorialDone(s) ? `Case ${caseNo} is ready` : 'Your first case is ready'}</h2>
              {s.run.length ? week : null}
              <p>{started ? 'You left this one half sorted. It is just as you left it.' : tutorialDone(s) ? 'Nine words, two sets of parents, one kid who does not belong.' : 'A guide walks you through a warm-up first. Then you get the real one.'}</p>
              <div className="actions center">
                <button type="button" className="btn" onClick={() => show(started ? 'play' : 'show')}>{started ? 'Carry on with the case' : 'Open today’s case'}</button>
                {tutorialDone(s) ? replay : null}
              </div>
            </>
          ) : (
            <>
              <p className="step">{player ? `Nothing on the desk yet, ${player}` : 'Nothing on the desk yet'}</p>
              <h2 id="h-h">Press the button on your box for today’s case</h2>
              {s.run.length ? week : null}
              <p>That is the real one, on your desk. There is nothing to tap on this page.</p>
              <p>Each press makes one fresh case and sends the link to your inbox. One case a day.{relay ? ' This page will wake up on its own once you press.' : ''}</p>
            </>
          )}
        </section>
      ) : null}

      {/* ---------- the case ---------- */}
      {inGame ? (
        <>
          <div className="daybar">
            <p><b>{s.free !== null ? (s.free ? `Case ${s.free} · practice` : 'The guided case · practice') : guiding ? `The guided case · Day ${s.day}` : `Case ${caseNo} · Day ${s.day}`}</b>{s.free === null && s.run.length ? <span> · {s.points} points this week</span> : null}</p>
            {week}
            <p className="fine">Solve a case most days for a week. One missed day is forgiven. More than one just delays the reward.</p>
          </div>
          {s.free !== null ? (
            <Game key={'free' + s.free + round} ci={s.free} coach={s.free === 0}>
              <p className="fine">Practice only. This one does not count toward the week.</p>
              <div className="actions"><button type="button" className="btn" onClick={() => { change((p) => ({ ...p, free: null })); show('home'); }}>Done</button></div>
            </Game>
          ) : view === 'show' ? (
            <Ceremony onDone={() => show(s.today ? 'home' : 'play')} />
          ) : guiding ? (
            <Game key={'warm' + round} ci={0} coach saved={half}
              onState={(g) => { if (now.current.today || now.current.warm) return; change((p) => ({ ...p, mid: { day: p.day, g } })); send('mid', { g }); }}
              onClosed={() => { setWarmEnd(true); change(warmedUp); send('warm'); }}>
              <p className="tomorrow">That was the warm-up. It does not count. Today’s real case is ready, and this time nobody helps.</p>
              <div className="actions"><button type="button" className="btn" onClick={() => { setWarmEnd(false); window.scrollTo(0, 0); }}>Play today’s real case</button></div>
            </Game>
          ) : (
            <Game key={'case' + (s.today ? s.today.ci : s.next) + '-' + round} ci={s.today ? s.today.ci : s.next} coach={false} saved={half}
              onState={(g) => { if (now.current.today) return; change((p) => ({ ...p, mid: { day: p.day, g } })); send('mid', { g }); }}
              onClosed={(r) => { setPlayed(now.current.day); change((p) => solveToday(p, r)); send('solve', { result: r }); }}>
              {s.ready ? claim : <p className="tomorrow">That is today’s case. Press the button tomorrow for a new one.</p>}
              <div className="actions"><button type="button" className="btn quiet" onClick={() => { setPlayed(null); show('home'); }}>Back to the front page</button></div>
            </Game>
          )}
          {s.free === null && view === 'play' && !s.today ? <p className="center"><button type="button" className="link" onClick={() => show('show')}>Watch the opening show again</button></p> : null}
        </>
      ) : null}
    </main>

    {trouble ? <p className="trouble" role="status">Could not reach the square just now. Your place is safe on this screen. It will try again.</p> : null}
    {/* ---------- tester panel: not part of the gift, and left out of the real build ---------- */}
    {__RELAY__ ? null : <aside className="tester" aria-label="Tester panel">
      {!panel ? <button type="button" className="tab" onClick={() => setPanel(true)}>Tester</button> : (
        <div className="sheet" role="dialog" aria-label="Tester panel">
          <div className="top"><h2>Tester panel</h2><button type="button" className="tbtn" onClick={() => { setPanel(false); setMail(false); }}>Close</button></div>
          <p className="note">Only for testing. The player never sees this panel. It stands in for the button, the inbox and the calendar.</p>
          <p className="state">Day {s.day}. Button {s.pressed ? 'pressed' : 'not pressed'} today. Today’s case {s.today ? 'solved' : 'not solved'}.</p>
          {mail ? (
            <div className="letter">
              <p className="from"><b>The Pun-nett Square</b> <span>email, just now</span></p>
              <h3>{letter[0]}</h3>
              <p>{letter[1]}</p>
              <button type="button" className="tbtn solid" onClick={openLink}>Tap the link: {letter[2]}</button>
            </div>
          ) : null}
          <div className="tools">
            <button type="button" className="tbtn solid" onClick={() => { change(press); setMail(true); }}>Press her button</button>
            <button type="button" className="tbtn" onClick={() => { setPlayed(null); setMail(false); change(nextDay); show('home'); }}>{s.today || !s.run.length || s.ready ? 'Go to tomorrow' : 'Miss today and go to tomorrow'}</button>
            <button type="button" className="tbtn" disabled={!!s.today || allPlayed(s)} onClick={() => { setPlayed(null); setMail(false); setWarmEnd(false); change((p) => solveToday(warmedUp({ ...p, pressed: true }), auto(p))); show('home'); }}>Solve today’s case for me</button>
          </div>
          <label>Jump to a day, as if every day before it was solved
            <select value="" onChange={(e) => { if (e.target.value !== '') { const n = Number(e.target.value);
              reset(n ? { ...fresh(), warm: true, day: n + 1, next: n + 1, run: Array(Math.min(n, WEEK - 1)).fill('S'), points: 84 * Math.min(n, WEEK - 1) } : fresh()); } }}>
              <option value="">Choose a day</option>
              {FAMILIES.slice(1).map((f, i) => <option key={f.id} value={i}>Day {i + 1} · {i ? '' : 'guided case and '}Case {i + 1}</option>)}
            </select>
          </label>
          <label>Open any case as practice (does not count)
            <select value="" onChange={(e) => { if (e.target.value !== '') { const n = Number(e.target.value); setRound((r) => r + 1); setPanel(false); change((p) => ({ ...p, free: n, stage: 'home' })); window.scrollTo(0, 0); } }}>
              <option value="">Choose a case</option>
              {FAMILIES.map((f, i) => <option key={f.id} value={i}>{i ? `Case ${i}` : 'The guided case'}</option>)}
            </select>
          </label>
          <div className="tools"><button type="button" className="tbtn" onClick={() => reset(fresh())}>Reset everything to day 1</button></div>
          <p className="note">A missed day never skips a case. Your place is saved, so you can close this page and come back.</p>
        </div>
      )}
    </aside>}
    </>
  );
}
