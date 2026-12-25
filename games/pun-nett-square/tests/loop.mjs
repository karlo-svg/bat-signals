// Checks the day and reward rules without a browser.
import { fresh, press, solveToday, nextDay, redeem, misses } from '../src/loop.js';
import { FAMILIES } from '../src/families.js';
import assert from 'node:assert/strict';

const r = { total: 90 };
const play = (pattern) => [...pattern].reduce((s, d, n, all) => {
  if (d === 'S') s = solveToday(press(s), { ...r, ci: s.next });
  return n < all.length - 1 || d === 'M' ? (d === 'S' && n === all.length - 1 ? s : nextDay(s)) : s;
}, fresh());

let s = play('SSSSSSS'); assert.equal(s.ready, true, 'seven solved days earn the reward'); assert.equal(s.next, 7);
s = play('SSSSSS'); assert.equal(s.ready, false, 'six days is not enough');
s = play('SSSMSSS'); assert.equal(s.ready, true, 'one missed day is forgiven'); assert.equal(misses(s), 1);
s = play('SSMSMSS'); assert.equal(s.ready, false, 'a second miss delays the reward'); assert.equal(s.points, 450, 'solved days are kept');
s = play('SSMSMSSS'); assert.equal(s.ready, true, 'one more solved day makes up for the second miss');
s = play('MMS'); assert.deepEqual(s.run, ['S'], 'missed days before the first solve do not count');
s = solveToday(solveToday(press(fresh()), { ...r, ci: 0 }), { ...r, ci: 1 }); assert.equal(s.next, 1, 'one case a day');
s = redeem(play('SSSSSSS'), 'game day'); assert.equal(s.ready, false); assert.deepEqual(s.run, []); assert.equal(s.rewards.length, 1);
assert.ok(FAMILIES.every((f) => f.hint && f.hint.length === 2), 'every case has two written hint pieces');
// Started before midnight, finished after: the day is not a miss and the solve counts in the new day.
const half = (st) => ({ ...st, mid: { day: st.day, g: { ci: st.next, phase: 0, checks: 1, bank: [] } } });
s = play('SS'); s = nextDay(s); s = nextDay(half(press(s)));
assert.equal(s.pressed, true, 'the press carries over midnight'); assert.equal(s.mid.day, s.day); assert.equal(misses(s), 0, 'no miss for a case in progress');
let t = solveToday(s, { ...r, ci: s.next }); assert.deepEqual(t.run, ['S', 'S', 'S']); assert.equal(t.carry, false);
t = nextDay(s); assert.equal(misses(t), 1, 'a second midnight on the same case is a miss'); assert.equal(t.pressed, false); assert.equal(t.mid, null);
s = nextDay({ ...press(play('S')), mid: { day: 1, g: { ci: 1, phase: 0, checks: 0, bank: Array(9 - FAMILIES[1].given.length).fill(0) } } }); assert.equal(s.pressed, false, 'only opening a case does not carry it');
// Out of cases: waiting days are not misses, and the week picks up when more arrive.
s = { ...play('SSS'), next: FAMILIES.length }; s = nextDay(nextDay(nextDay(s)));
assert.equal(misses(s), 0, 'no misses while there is nothing to play'); assert.equal(s.run.length, 3);
s = nextDay({ ...fresh(), ...{ day: 3, next: 2, run: ['S', 'S'], points: 180 } }); assert.equal(misses(s), 1, 'a record saved before this change still loads and counts');
console.log('Day and reward rules pass.');
