// The rules, with no screen: one order at a time, who can do what next, the emails, the fridge and the ledger.
// In the finished gift these live on the relay. Here they run in the page so the mockup can be played.
import { MENU, needs } from './house.js';
import { FRUIT, STAPLES, learn, nameOf } from './fruit.js';

export const SAVED = 13; // two juices down the road cost $26

const own = (id) => { const m = MENU.find((x) => x.id === id); return { name: m.name, items: m.items, ginger: !!m.ginger }; };
const past = (day, id, review) => ({ no: 0, day, ...own(id), signed: 'stamp', review, sample: true });

export const fresh = (today = localDate(new Date())) => ({
  rev: 0,
  start: today,             // the real date of day 0
  day: 0,
  nextNo: 7,
  fridge: ['apple', 'beet', 'carrot', 'celery', 'pomegranate', 'ginger'],
  wishes: [],               // { id, state: 'wished' | 'in' }
  order: null,              // the one live order: waiting | missing | bought | making
  ledger: [past(-8, 'red', 0), past(-7, 'green', 1), past(-6, 'dracula', 0), past(-3, 'red', 2), past(-2, 'dracula', 0), past(-1, 'red', 1)].map((e, i) => ({ ...e, no: i + 1 })),
  mail: { drinker: [], maker: [] },
  vetoed: null,             // the month the veto was last used
  light: 'off',
  play: null,               // the glass being filled right now, so a reload does not lose it
  flat: null,               // the day a half-filled glass was thrown out
  seen: { drinker: [], maker: [] }, // ribbons already tapped or put away
});

export function localDate(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function dateOf(s, day = s.day) { const [y, m, d] = s.start.split('-').map(Number); return new Date(y, m - 1, d + day); }
export const dateLabel = (s, day, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => dateOf(s, day).toLocaleDateString('en-US', opts);

let n = 0;
const send = (s, who, type, data = {}) => ({ ...s, mail: { ...s.mail, [who]: [{ id: `${s.rev}-${n++}`, type, day: s.day, read: false, ...data }, ...s.mail[who]].slice(0, 30) } });
const month = (s) => localDate(dateOf(s)).slice(0, 7);
export const vetoLeft = (s) => s.vetoed !== month(s);
export const unsigned = (s) => s.ledger.filter((e) => !e.signed);
export const missingFor = (s, o) => needs(o).filter((id) => !s.fridge.includes(id));

// One press of the box, one juice. He may play once he has pressed, until an order goes in or midnight comes.
// If that order ends without a juice (poured out, vetoed, never arrived), the same press still counts and he plays again.
export const canPlay = (s) => !s.order && (s.light === 'pressed' || !!s.play);
// A glass begun before midnight and finished after it is still good: the page may not have heard about midnight yet.
const late = (s, day) => !s.order && s.flat != null && day === s.flat;

export const stale = (s) => !!s.order && s.order.day < s.day;

// Every way an order can end goes through one of these two, so nothing is ever left half open.
const finish = (s, day, signed = null) => {
  const { no, name, items, ginger, crushed, extras } = s.order;
  return { ...s, order: null, ledger: [...s.ledger, { no, name, items, ginger, crushed, extras, day, signed, review: null }] };
};
// Closed without a juice. The maker is asked, in case one was made and nobody pressed anything.
const drop = (s, why) => send({ ...s, order: null, light: 'pressed' }, 'maker', 'closed', { order: s.order, why });

export const RULES = {
  // The button always works. A new day means a new juice, whatever yesterday was left in the middle of.
  press(s) {
    if (s.order && !stale(s)) return s;
    const clear = s.order ? drop(s, 'new') : s;
    return send({ ...clear, light: 'pressed', flat: null }, 'drinker', 'open');
  },
  // A full glass is an order. There is no separate send step to forget.
  order(s, o) {
    if (!canPlay(s) && !late(s, o.began)) return s;
    const order = { no: s.nextNo, name: o.name, items: o.items, ginger: !!o.ginger, aim: o.aim || null, crushed: !!o.crushed, sliced: o.sliced || null, extras: o.extras || null, day: s.day, status: 'waiting', missing: [] };
    return send({ ...s, order, nextNo: s.nextNo + 1, play: null, flat: null, light: 'off' }, 'maker', 'order', { order });
  },
  // The drinker changes his mind. Fine until the juicer is running.
  cancel(s) { return s.order && s.order.status !== 'making' ? drop(s, 'cancel') : s; },
  // An order from an earlier day: he says whether the juice ever showed up.
  settle(s, { got }) {
    if (!stale(s)) return s;
    return got ? send(finish(s, s.order.status === 'making' ? s.day : s.order.day, 'stamp'), 'maker', 'signed', { order: s.order, review: null }) : drop(s, 'stale');
  },
  start(s) {
    if (s.order?.status !== 'waiting') return s;
    return send({ ...s, order: { ...s.order, status: 'making' } }, 'drinker', 'making', { order: s.order });
  },
  // Also allowed once juicing has started: that is usually when you find out.
  missing(s, ids) {
    if (!['waiting', 'making'].includes(s.order?.status) || !ids.length) return s;
    const order = { ...s.order, status: 'missing', missing: ids };
    return send({ ...s, order, fridge: s.fridge.filter((f) => !ids.includes(f)) }, 'drinker', 'missing', { order });
  },
  bought(s) {
    if (s.order?.status !== 'missing') return s;
    return send({ ...s, order: { ...s.order, status: 'bought' } }, 'maker', 'bought', { order: s.order });
  },
  // The groceries landed: the same order goes straight to juicing. Also allowed if the maker found some before the drinker shopped.
  restock(s) {
    if (!['missing', 'bought'].includes(s.order?.status)) return s;
    const order = { ...s.order, status: 'making' };
    return send({ ...s, order, fridge: [...new Set([...s.fridge, ...s.order.missing])] }, 'drinker', 'making', { order });
  },
  // Works from any step: the juice may be made before anyone touches the phone.
  deliver(s) {
    if (!s.order) return s;
    return send(finish(s, s.order.status === 'making' ? s.day : s.order.day), 'drinker', 'delivered', { order: s.order });
  },
  veto(s) {
    if (s.order?.status !== 'waiting' || !vetoLeft(s)) return s;
    return send({ ...s, order: null, light: 'pressed', vetoed: month(s) }, 'drinker', 'vetoed', { order: s.order });
  },
  // A juice made without an order, or instead of one. It closes whatever he had open, a half-filled glass included.
  log(s, id) {
    const o = own(id);
    return send({ ...s, order: null, play: null, light: 'off', nextNo: s.nextNo + 1, ledger: [...s.ledger, { no: s.nextNo, ...o, day: s.day, signed: null, review: null }] }, 'drinker', 'delivered', { order: { ...o, no: s.nextNo } });
  },
  // From the "did you make it?" email: count a juice whose order was closed.
  count(s, id) {
    const m = s.mail.maker.find((x) => x.id === id && x.type === 'closed');
    if (!m || s.ledger.some((e) => e.no === m.order.no)) return s;
    const { no, name, items, ginger, crushed, extras, day } = m.order;
    return send({ ...s, ledger: [...s.ledger, { no, name, items, ginger, crushed, extras, day, signed: null, review: null }] }, 'drinker', 'delivered', { order: m.order });
  },
  unlog(s, no) { return { ...s, ledger: s.ledger.filter((e) => e.no !== no || e.signed) }; },
  sign(s, { no, mark, review }) {
    const e = s.ledger.find((x) => x.no === no);
    if (!e || e.signed) return s;
    return send({ ...s, ledger: s.ledger.map((x) => (x === e ? { ...x, signed: mark, review } : x)) }, 'maker', 'signed', { order: e, review });
  },
  stampAll(s) { return unsigned(s).length ? { ...s, ledger: s.ledger.map((e) => (e.signed ? e : { ...e, signed: 'stamp' })) } : s; },
  // The fridge is too empty to play: he can say so once a day.
  nudge(s) { return s.nudged === s.day ? s : send({ ...s, nudged: s.day }, 'maker', 'empty'); },
  fridge(s, id) {
    const has = s.fridge.includes(id);
    return { ...s, fridge: has ? s.fridge.filter((x) => x !== id) : [...s.fridge, id], wishes: s.wishes.map((w) => (w.id === id ? { ...w, state: has ? 'wished' : 'in' } : w)) };
  },
  // The maker stocks something new, wished for or not.
  stock(s, id) {
    if (s.fridge.includes(id)) return s;
    return { ...s, fridge: [...s.fridge, id], known: [...new Set([...(s.known || []), id])], wishes: s.wishes.map((w) => (w.id === id ? { ...w, state: 'in' } : w)) };
  },
  wish(s, id) { return s.wishes.some((w) => w.id === id) ? s : { ...s, wishes: [...s.wishes, { id, state: s.fridge.includes(id) ? 'in' : 'wished' }] }; },
  unwish(s, id) { return { ...s, wishes: s.wishes.filter((w) => w.id !== id) }; },
  // Saves the glass as it fills. Quitting (null) keeps the press, so he can start another.
  play(s, play) {
    if (!play) return s.play ? { ...s, play: null, light: 'pressed' } : s;
    return canPlay(s) || late(s, play.began) ? { ...s, play, flat: null } : s;
  },
  read(s, { who, id }) { return { ...s, mail: { ...s.mail, [who]: s.mail[who].map((m) => (m.id === id ? { ...m, read: true } : m)) } }; },
  seen(s, { who, id } = {}) { return who && id ? { ...s, seen: { ...s.seen, [who]: [...(s.seen?.[who] || []), id].slice(-60) } } : s; },
  // Midnight. A juice being made counts as delivered, because nobody juices overnight. A half-filled glass goes flat.
  // An order nobody answered, or one waiting on groceries, stays, and the drinker is asked about it.
  nextDay(s) {
    const t = s.order?.status === 'making' ? send(finish(s, s.day), 'drinker', 'delivered', { order: s.order }) : s;
    return { ...t, day: s.day + 1, light: 'off', flat: s.play ? s.day : null, play: null };
  },
  reset() { return fresh(); },
};

// Every ingredient the walk mentions, so hand-typed ones get their picture before anything draws them.
export const meet = (s) => learn([...s.fridge, ...s.wishes.map((w) => w.id), ...(s.known || []), ...Object.keys(s.order?.items || {}), ...s.ledger.flatMap((e) => Object.keys(e.items)), ...(s.play?.crate || [])]);

export function act(s, type, data) {
  const next = RULES[type](s, data);
  if (next !== s) meet(next);
  return next === s ? s : { ...next, rev: s.rev + 1 };
}

// Too hot for him. Ginger is allowed, a little at a time.
const HOT = /cayenne|jalap|chil[il]|habanero|pepper(?!mint)|serrano|sriracha|tabasco|wasabi|horseradish|hot sauce|ghost/i;
export const tooSpicy = (t) => HOT.test(t);
// A typed wish: matches a known fruit when it can, otherwise keeps the words.
export function wishId(text) {
  const t = text.trim().toLowerCase();
  const hit = [...Object.keys(FRUIT), 'ginger'].find((k) => t === k || t === k + 's' || t === nameOf(k).toLowerCase());
  return hit || t.slice(0, 24);
}

export function stats(s) {
  const days = new Set(s.ledger.map((e) => e.day));
  let streak = 0, d = days.has(s.day) ? s.day : s.day - 1; // today does not break a streak until it is over
  while (days.has(d)) { streak++; d--; }
  return { count: s.ledger.length, streak, saved: s.ledger.length * SAVED, week: s.ledger.filter((e) => e.day > s.day - 7).length };
}

// Whose move it is, for the guide at the top of the mockup.
export function whoseMove(s) {
  const o = s.order;
  if (o && stale(s)) return { who: 'drinker', tab: 'juice', text: `says what happened to ${o.name}, or just presses the button again` };
  if (o) {
    return {
      waiting: { who: 'maker', tab: 'mail', text: `answers the email about ${o.name}` },
      missing: { who: 'drinker', tab: 'mail', text: `buys ${list(o.missing)} from the email` },
      bought: { who: 'maker', tab: 'desk', text: 'taps “Restocked” when the groceries land' },
      making: { who: 'maker', tab: 'desk', text: `makes ${o.name}, then taps “Delivered”` },
    }[o.status];
  }
  if (unsigned(s).length) return { who: 'drinker', tab: 'juice', text: `signs for ${unsigned(s)[0].name}` };
  if (s.play) return { who: 'drinker', tab: 'juice', text: 'finishes filling the glass' };
  if (s.light === 'pressed') return { who: 'drinker', tab: 'juice', text: 'plays for a juice' };
  return { who: 'drinker', tab: 'shelf', text: 'presses the button' };
}
export const list = (ids) => { const w = ids.map((i) => nameOf(i).toLowerCase()); return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1]; };
export { STAPLES };
