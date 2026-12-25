// The real gift's store: the online relay keeps the one true record of her week.
// The page never sends its whole state. It sends small actions (mid, warm, solve, claim, redeem) and
// the relay applies them with the same rule file (loop.js) and answers with the new state.
// Names and the access token arrive in the page from the relay (window.BAT_BOOT, window.BAT_TOKEN).
export function connect() {
  const boot = window.BAT_BOOT, token = window.BAT_TOKEN;
  const run = window.google && window.google.script && window.google.script.run;
  if (!boot || !boot.state || !run) return null;
  const call = (action, args) => new Promise((ok, no) => window.google.script.run.withSuccessHandler(ok).withFailureHandler(no).api(token, action, { gift: boot.gift, ...args }));

  let chain = Promise.resolve(), waiting = 0, onState = () => {}, onTrouble = () => {};
  let midData = null, midTimer = null;
  // One call at a time, in order. Only the answer to the last call in the queue is adopted, so an
  // older answer can never undo something she has done since.
  const send = (action, args) => {
    waiting++;
    chain = chain.then(() => call(action, args)).then(
      (b) => { waiting--; onTrouble(false); if (!waiting && b && b.state) onState(b.state); },
      () => { waiting--; onTrouble(true); },
    );
  };
  const flushMid = () => { clearTimeout(midTimer); if (midData) { const data = midData; midData = null; send('act', { type: 'mid', data }); } };

  return {
    boot,
    listen(state, trouble) { onState = state; onTrouble = trouble; },
    act(type, data) {
      // A half-played board changes with every move: wait for a pause, then send the newest only.
      if (type === 'mid') { midData = data; clearTimeout(midTimer); midTimer = setTimeout(flushMid, 1500); return; }
      if (type === 'solve' || type === 'warm') { midData = null; clearTimeout(midTimer); } else flushMid();
      send('act', { type, data: data || {} });
    },
    refresh() { if (!waiting && !midData) send('state'); },
  };
}
