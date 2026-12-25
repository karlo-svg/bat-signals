// The rules, checked without a browser.
import assert from 'node:assert/strict';
import { RULES, act, fresh, stale, stats, tooSpicy, canPlay, unsigned, vetoLeft, whoseMove, wishId } from '../src/orders.js';
import { MENU, nameGlass, recipe, amount } from '../src/house.js';
import { FRUIT, ground, juiceColor } from '../src/fruit.js';

const run = (s, ...steps) => steps.reduce((x, [t, d]) => act(x, t, d), s);
const red = MENU[0];
let s = fresh('2026-12-22');
const c0 = stats(s).count;

// happy path
s = run(s, ['press'], ['order', red]);
assert.equal(s.order.status, 'waiting'); assert.equal(s.mail.maker[0].type, 'order');
assert.equal(act(s, 'order', red), s, 'only one live order');
s = run(s, ['start'], ['deliver']);
assert.equal(s.order, null); assert.equal(stats(s).count, c0 + 1); assert.equal(stats(s).saved, (c0 + 1) * 13);
const no = unsigned(s)[0].no;
s = run(s, ['sign', { no, mark: 'stamp', review: 0 }]);
assert.equal(unsigned(s).length, 0); assert.equal(act(s, 'sign', { no, mark: 'x', review: 1 }), s, 'cannot sign twice');

// missing ingredients: he shops, the order freezes, and carries on after the restock
let m = run(fresh('2026-12-22'), ['press'], ['order', red], ['missing', ['beet', 'ginger']]);
assert.ok(!m.fridge.includes('beet')); assert.equal(m.mail.drinker[0].type, 'missing'); assert.equal(act(m, 'start'), m, 'frozen');
assert.equal(whoseMove(m).who, 'drinker');
m = run(m, ['bought']); assert.equal(whoseMove(m).who, 'maker');
m = run(m, ['restock']); assert.equal(m.order.status, 'making'); assert.ok(m.fridge.includes('beet') && m.fridge.includes('ginger'));
assert.equal(act(run(fresh(), ['press'], ['order', red]), 'missing', []).order.status, 'waiting', 'an empty list does nothing');

// one veto a month
let v = run(fresh('2026-12-30'), ['press'], ['order', red], ['veto']);
assert.equal(v.order, null); assert.equal(vetoLeft(v), false);
v = run(v, ['order', red]); assert.equal(act(v, 'veto'), v); v = run(v, ['nextDay'], ['nextDay']); assert.equal(vetoLeft(v), true);

// streaks
let d = fresh('2026-12-22'); assert.equal(stats(d).streak, 3, 'today does not break it yet');
d = run(d, ['log', 'red']); assert.equal(stats(d).streak, 4); d = run(d, ['log', 'red']); assert.equal(stats(d).streak, 4, 'two in a day is one day');
d = run(d, ['nextDay'], ['nextDay']); assert.equal(stats(d).streak, 0);

// wishes and spice
for (const t of ['Cayenne', 'jalapeño', 'chili flakes', 'red pepper', 'Habanero']) assert.ok(tooSpicy(t), t);
for (const t of ['peppermint', 'ginger', 'kale', 'orange']) assert.ok(!tooSpicy(t), t);
assert.equal(wishId(' Oranges '), 'orange'); assert.equal(wishId('kale'), 'kale');
let w = run(fresh(), ['wish', 'orange'], ['fridge', 'orange']); assert.equal(w.wishes[0].state, 'in'); assert.ok(w.fridge.includes('orange'));

// names and amounts
assert.equal(nameGlass({ beet: 1, apple: 2, carrot: 2 }), 'House Red'); assert.equal(amount('pomegranate', 3), '1½ pomegranates'); assert.equal(amount('pomegranate', 2), '1 pomegranate');
assert.equal(amount('celery', 2), '4 celery stalks'); assert.equal(amount('pineapple', 3), '¾ pineapple'); assert.equal(amount('pineapple', 2), 'half a pineapple');
for (const a of Object.keys(FRUIT)) for (const b of Object.keys(FRUIT)) { const items = a === b ? { [a]: 5 } : { [a]: 3, [b]: 2 }; assert.ok(!/undefined/.test(nameGlass(items) + recipe({ items }))); assert.match(ground(juiceColor(items)), /^#[0-9a-f]{6}$/); }

// the ribbon says the one thing that matters now, and moves on with the order
const { notices } = await import('../src/notices.js');
const top = (s, who) => notices(s, who)[0]?.text;
let r = fresh('2026-12-22'); assert.equal(top(r, 'drinker'), undefined); assert.equal(top(r, 'maker'), undefined);
r = run(r, ['press'], ['order', red]); assert.match(top(r, 'maker'), /wants juice: House Red/); assert.equal(top(r, 'drinker'), undefined);
assert.equal(top(act(r, 'seen', { who: 'maker', id: notices(r, 'maker')[0].id }), 'maker'), undefined, 'put away');
assert.match(top(act(r, 'veto'), 'drinker'), /vetoed/);
r = run(r, ['missing', ['beet']]); assert.match(top(r, 'drinker'), /Out of beets/); assert.equal(top(r, 'maker'), undefined);
r = run(r, ['bought']); assert.match(top(r, 'maker'), /bought beets/); r = run(r, ['restock']); assert.match(top(r, 'drinker'), /is making your House Red/);
r = run(r, ['deliver']); assert.equal(top(r, 'drinker'), 'Your House Red is here'); r = run(r, ['sign', { no: unsigned(r)[0].no, mark: 'stamp', review: 0 }]); assert.equal(top(r, 'drinker'), undefined); assert.match(top(r, 'maker'), /signed for House Red/);
r = run(fresh('2026-12-22'), ['wish', 'orange']); assert.match(top(r, 'maker'), /wants oranges/); r = run(r, ['fridge', 'orange']); assert.match(top(r, 'drinker'), /In the fridge now: oranges/); assert.equal(top(r, 'maker'), undefined);
r = run(fresh('2026-12-22'), ['press'], ['order', red], ['nextDay']); assert.match(top(r, 'drinker'), /Did you get your/); r = run(r, ['press']); assert.match(top(r, 'maker'), /Did you make the/);
const { seen, ...before } = fresh(); assert.equal(top(run(before, ['log', 'red']), 'drinker'), 'Your House Red is here', 'an older save works');

// the press won: the name comes from the worst thing that fell in, and junk is never something to buy
const { nameCrushed } = await import('../src/house.js');
assert.equal(nameCrushed({ '!onion': 3, '!duck': 1 }), 'Duck Juice'); assert.equal(nameCrushed({ plum: 2 }), 'Plum Juice'); assert.equal(nameCrushed({}), 'Everything Juice');
r = run(fresh('2026-12-22'), ['press'], ['order', { name: 'Sock Juice', items: { beet: 6 }, crushed: true, sliced: { beet: 1 }, extras: { '!sock': 2 } }], ['deliver']); assert.deepEqual(r.ledger.at(-1).extras, { '!sock': 2 });

// ---------- nothing gets stuck ----------
const day0 = () => fresh('2026-12-22');
// He never finished the glass, the juice got made anyway, and the next day he presses the button again.
let k = run(day0(), ['press'], ['play', { crate: ['beet', 'apple'], poured: ['beet'], ginger: false }], ['log', 'red'], ['nextDay'], ['press']);
assert.equal(k.play, null); assert.equal(k.order, null); assert.equal(k.mail.drinker[0].type, 'open'); assert.equal(stats(k).count, 7);
k = run(day0(), ['press'], ['play', { crate: ['beet', 'apple'], poured: ['beet'], ginger: false }], ['nextDay']); assert.equal(k.play, null); assert.equal(k.flat, 0);
// He ordered, the juice got made, nobody tapped anything, and the next day he presses again. It can still be counted, once, on the right day.
k = run(day0(), ['press'], ['order', red], ['nextDay'], ['press']); assert.equal(k.order, null); assert.equal(k.light, 'pressed');
const ask = k.mail.maker.find((m) => m.type === 'closed').id; k = run(k, ['count', ask], ['count', ask]); assert.equal(stats(k).count, 7); assert.equal(k.ledger.at(-1).day, 0);
// Or he says he got it.
k = run(day0(), ['press'], ['order', red], ['nextDay'], ['settle', { got: true }]); assert.equal(k.ledger.at(-1).day, 0); assert.equal(k.order, null);
// "In progress" but never "Delivered": midnight counts it.
k = run(day0(), ['press'], ['order', red], ['start'], ['nextDay']); assert.equal(k.order, null); assert.equal(k.ledger.at(-1).day, 0);
// Made before touching the phone, from any step.
for (const steps of [[], [['start']], [['missing', ['beet']]], [['missing', ['beet']], ['bought']]]) { k = run(day0(), ['press'], ['order', red], ...steps, ['deliver']); assert.equal(k.order, null); assert.equal(stats(k).count, 7); }
// A different juice closes his order. A mistaken "in progress" can still become "missing".
assert.equal(run(day0(), ['press'], ['order', red], ['log', 'dracula']).order, null); assert.equal(run(day0(), ['press'], ['order', red], ['start'], ['missing', ['beet']]).order.status, 'missing');

// One press, one juice.
const glass = { began: 0, crate: ['beet', 'apple'], poured: ['beet'], ginger: false };
k = day0(); assert.equal(act(k, 'order', red), k, 'no press, no order'); assert.equal(act(k, 'play', glass), k, 'no press, no game');
k = run(k, ['press'], ['order', red], ['deliver']); assert.ok(!canPlay(k)); assert.equal(act(k, 'order', red), k, 'one press is one juice'); assert.ok(canPlay(act(k, 'press')));
// No juice came of it, so the press still counts: poured out, poured out while shopping, vetoed, never arrived, quit half way.
for (const steps of [[['cancel']], [['missing', ['beet']], ['cancel']], [['missing', ['beet']], ['bought'], ['cancel']], [['veto']], [['nextDay'], ['settle', { got: false }]]]) { k = run(day0(), ['press'], ['order', red], ...steps); assert.ok(canPlay(k)); assert.equal(act(k, 'order', red).order.status, 'waiting'); }
k = run(day0(), ['press'], ['play', glass], ['play', null]); assert.ok(canPlay(k)); assert.ok(!canPlay(act(k, 'nextDay')), 'a press lasts until midnight');
assert.ok(!canPlay(run(day0(), ['press'], ['order', red], ['nextDay'], ['settle', { got: true }])));
// Midnight in the middle of a game: the glass he was filling can still be finished, once.
k = run(day0(), ['press'], ['play', glass], ['nextDay']); assert.equal(act(k, 'order', { ...red, began: 0 }).order.status, 'waiting'); assert.equal(act(k, 'play', glass).play.poured.length, 1); assert.equal(act(k, 'order', red), k);
assert.equal(act(run(k, ['order', { ...red, began: 0 }], ['deliver']), 'order', { ...red, began: 0 }).order, null);
// Saved before this rule, half way through a glass: it carries on.
k = { ...day0(), light: 'off', play: { ...glass, began: undefined } }; assert.equal(act(k, 'order', red).order.status, 'waiting');

// Fuzz: thousands of random walks. From wherever they end up, tomorrow's press must always give him a clean start,
// today's order must always have a way out for both of them, and no juice is ever counted twice.
let seed = 7; const rnd = (m) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % m; };
const names = Object.keys(RULES).filter((r) => r !== 'reset');
const arg = (r, x) => ({ order: MENU[rnd(7)], missing: ['beet'], log: 'red', fridge: 'beet', wish: 'kale', unwish: 'kale', stock: 'hay', settle: { got: !!rnd(2) }, play: rnd(2) ? { crate: ['beet', 'apple'], poured: [], ginger: false } : null,
  count: x.mail.maker[rnd(Math.max(1, x.mail.maker.length))]?.id, unlog: x.ledger.at(-1)?.no, sign: { no: unsigned(x)[0]?.no, mark: 'stamp', review: 0 }, read: { who: 'drinker', id: x.mail.drinker[0]?.id } }[r]);
for (let i = 0; i < 3000; i++) {
  let x = day0();
  for (let j = 0; j < 25; j++) {
    const r = names[rnd(names.length)]; x = act(x, r, arg(r, x));
    assert.equal(new Set(x.ledger.map((e) => e.no)).size, x.ledger.length, 'a juice was counted twice'); assert.ok(whoseMove(x).text);
    assert.ok(!x.play || canPlay(x)); if (x.order) { assert.equal(act(x, 'deliver').order, null); if (x.order.status !== 'making') assert.ok(canPlay(act(x, 'cancel')), 'pouring out lost the press'); }
    const t = run(x, ['nextDay'], ['press']); assert.equal(t.order, null, 'stuck after ' + r); assert.equal(t.play, null); assert.equal(act(t, 'order', red).order.status, 'waiting');
  }
}

// hand-typed ingredients
let h = act(day0(), 'stock', 'hay'); assert.ok(h.fridge.includes('hay')); assert.equal(FRUIT.hay.label, 'Hay'); assert.equal(amount('hay', 2), '2 handfuls of hay');
assert.equal(nameGlass({ beet: 3, hay: 2 }), 'Blood Hay Situation'); assert.equal(wishId('Hay'), 'hay');
act(day0(), 'stock', '<b>x'); assert.ok(!/<b>/.test(FRUIT['<b>x'].svg), 'typed text cannot become markup'); act(day0(), 'stock', 'constructor'); assert.equal(FRUIT.constructor.label, 'Constructor');
console.log('orders: ok');
