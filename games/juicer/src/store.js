// Keeps the walk-through. Three places, because a reload must never lose progress:
// this browser, the hosting page's own hand-over when it updates, and the artifact's saved data.
import { useEffect, useRef, useState } from 'react';
import { fresh, act, meet } from './orders.js';

const KEY = 'juice-walk-1', DOC = 'walk/state';
const good = (s) => s && typeof s.rev === 'number' && Array.isArray(s.ledger) && s.mail?.drinker;
const local = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return good(s) ? s : null; } catch { return null; } };

export function useWalk() {
  const [s, setS] = useState(() => { const first = local() || fresh(); meet(first); return first; });
  const cur = useRef(s); cur.current = s;
  const db = useRef(null), touched = useRef(false), timer = useRef(0), busy = useRef(false);

  const flush = async () => {
    if (!db.current || busy.current) return;
    busy.current = true; const sent = cur.current;
    try { await db.current.doc(DOC).set({ json: JSON.stringify(sent) }); } catch { /* the browser copy still holds it */ }
    busy.current = false; if (cur.current.rev !== sent.rev) flush();
  };
  const take = (n) => { meet(n); cur.current = n; setS(n); };
  const go = (type, data) => {
    const n = act(cur.current, type, data);
    if (n === cur.current) return;
    touched.current = true; take(n);
    try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
    clearTimeout(timer.current); timer.current = setTimeout(flush, 500);
  };

  useEffect(() => {
    const hot = window.claude?.hot;
    hot?.snapshot?.(() => ({ walk: cur.current }));
    const back = (d) => { if (good(d?.walk) && d.walk.rev > cur.current.rev) take(d.walk); };
    if (hot?.ready) hot.ready(back); else back(hot?.data);
    (async () => {
      try {
        const d = await window.claude?.use?.('db'); if (!d) return;
        const snap = await d.doc(DOC).get();
        const saved = snap.exists ? JSON.parse(snap.data().json) : null;
        // If something was already clicked while this was loading, what is on screen wins.
        if (good(saved) && !touched.current && saved.rev > cur.current.rev) take(saved);
        db.current = d; if (touched.current) flush();
      } catch { /* works without it */ }
    })();
  }, []);
  return [s, go];
}
