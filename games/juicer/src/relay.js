// Keeps the page and the relay on the same story. A tap changes the screen at once, using the same rules the relay runs,
// then goes to the relay in order. When everything has gone through, the relay's own copy replaces what is on screen.
import { useEffect, useRef, useState } from 'react';
import { act, canPlay, meet } from './orders.js';

const plain = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));
// Inside Apps Script: google.script.run. In the local preview: POST /api.
const call = (action, args) => new Promise((ok, bad) => {
  const all = { gift: 'juice', ...args }, run = window.google?.script?.run;
  if (run) run.withSuccessHandler(ok).withFailureHandler((e) => bad(new Error(e?.message || String(e)))).api(window.BAT_TOKEN, action, all);
  else fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: window.BAT_TOKEN, action, args: all }) }).then((r) => r.json()).then((j) => (j.error ? bad(new Error(j.error)) : ok(j.result))).catch(bad);
});
const ONCE = ['log', 'fridge']; // sent twice, these would count twice or undo themselves
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function useRelay(boot, who) {
  const [s, setS] = useState(() => { meet(boot.state); return boot.state; }), [trouble, setTrouble] = useState('');
  const cur = useRef(s), queue = useRef([]), busy = useRef(false), known = useRef(boot.state.rev);
  const take = (n) => { meet(n); cur.current = n; setS(n); };

  const flush = async () => {
    if (busy.current) return;
    busy.current = true; let last = null, tries = 0;
    while (queue.current.length) {
      const job = queue.current[0];
      try {
        last = (await call('act', job)).state; known.current = last.rev; queue.current.shift(); tries = 0; setTrouble('');
      } catch (e) {
        if (/expired|not allowed/i.test(e.message)) { queue.current = []; last = null; setTrouble(e.message); break; }
        setTrouble('Can’t reach JuiceTracker. Keep this page open and your last tap will go through.');
        await wait(Math.min(20000, 1500 * 2 ** tries++));
        // The tap may have landed even though the answer got lost.
        try { const now = (await call('state')).state; if (now.rev !== known.current && ONCE.includes(job.type)) queue.current.shift(); known.current = now.rev; last = now; } catch { /* still away */ }
      }
    }
    busy.current = false; if (last) take(last); else sync(true);
  };
  const go = (type, data) => {
    const n = act(cur.current, type, data);
    if (n === cur.current) return;
    take(n);
    // Only the newest glass matters, and an order replaces it. The first in line may already be on its way, so it stays.
    if (type === 'play' || type === 'order') queue.current = queue.current.filter((j, i) => j.type !== 'play' || (i === 0 && busy.current));
    queue.current.push({ type, data: plain(data) }); flush();
  };
  // What the other person did, picked up while this page is idle. Never in the middle of his own game.
  const sync = async (force) => {
    if (!force && (busy.current || document.hidden || (who === 'drinker' && cur.current.play))) return;
    const rev = cur.current.rev;
    try {
      const n = (await call('state')).state;
      if (busy.current || cur.current.rev !== rev) return;
      known.current = n.rev; if (!queue.current.length && JSON.stringify(n) !== JSON.stringify(cur.current)) take(n);
      if (!force) setTrouble('');
    } catch (e) { if (/expired/i.test(e.message)) setTrouble(e.message); }
  };
  useEffect(() => {
    let id; let quick = 60;
    // While he is being told to press the box, look more often (for five minutes), so the page opens soon after he does.
    const pace = () => (who === 'drinker' && !cur.current.order && !canPlay(cur.current) && !document.hidden && quick-- > 0 ? 5000 : 12000);
    const again = () => { id = setTimeout(async () => { await sync(); again(); }, pace()); }; again();
    const back = () => { if (!document.hidden) { quick = 60; sync(); } }, leave = (e) => { if (queue.current.length) e.preventDefault(); };
    document.addEventListener('visibilitychange', back); window.addEventListener('beforeunload', leave);
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', back); window.removeEventListener('beforeunload', leave); };
  }, []);
  return [s, go, trouble];
}
