// Where her place in the week is kept. Two copies: this browser (instant), and the page's own
// saved record (so closing the tab, or opening the link on another device, keeps her place).
// The record belongs to the build, not to a person or a device: there is one player.
const KEY = 'punnett-loop';
const wait = (ms) => new Promise((done) => setTimeout(() => done(undefined), ms));

export function loadLocal(fresh) {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); }
}
export function saveLocal(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

let doc = null;        // the saved record, once it has answered a read
let queued = null;     // newest state waiting to be written
let writing = false;

// Reads the saved record. Gives { found, state }. found is false when the record could not be reached,
// and then nothing is ever written to it: a timeout does not mean it is empty.
export async function readSaved() {
  try {
    if (!window.claude || !window.claude.use) return { found: false };
    const db = await Promise.race([window.claude.use('db'), wait(10000)]);
    if (!db) return { found: false };
    const ref = db.doc('state/loop');
    const snap = await Promise.race([ref.get(), wait(10000)]);
    if (!snap) return { found: false };
    if (!snap.exists && snap.metadata && snap.metadata.fromCache) return { found: false };
    doc = ref;
    return { found: true, state: snap.exists ? { ...snap.data() } : null };
  } catch { return { found: false }; }
}

// Writes the newest state, one write at a time.
export function writeSaved(s) {
  if (!doc) return;
  queued = s;
  if (writing) return;
  writing = true;
  (async () => {
    while (queued) {
      const next = queued; queued = null;
      try { await doc.set(JSON.parse(JSON.stringify(next))); } catch { /* keep the browser copy */ }
    }
    writing = false;
  })();
}
