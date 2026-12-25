// The real-world loop, as rules with no screen: days, one case a day, the week-long run and the reward.
// In the finished gift these rules live on the server. Here they run in the page so the mockup can be played.
import { FAMILIES } from './families.js';

export const WEEK = 7;      // days in a run
export const OOPS = 1;      // missed days forgiven per run

export const fresh = () => ({
  stage: 'home',            // home | reward | redeemed
  day: 1,
  pressed: false,           // has the button been pressed today
  warm: false,              // the guided case (case 0) has been played. It is a warm-up: no points, no day used
  next: 0,                  // index of the next unreleased case
  today: null,              // result of today's case once solved: { ci, total, rank, scandal, sad }
  run: [],                  // this run, one letter per day: S solved, M missed
  ready: false,             // a reward is waiting to be claimed
  rewards: [],              // what has been redeemed so far
  points: 0,                // points earned in this run
  free: null,               // a case opened from the tester panel: does not count
  carry: false,             // today's case was started yesterday and carried over midnight
  mid: null,                // today's half-played case, { day, g }, so a closed tab can pick it up
  at: 0,                    // when this record last changed; the newer copy wins
});

export const tutorialDone = (s) => s.warm || s.next > 0;
// The guided case is finished. Day 1 carries on with a real case, so nothing is scored and the day stays open.
export function warmedUp(s) { return s.today ? s : { ...s, warm: true, next: Math.max(s.next, 1), mid: null }; }
export const allPlayed = (s) => s.next >= FAMILIES.length;
export const misses = (s) => s.run.filter((d) => d === 'M').length;

export function press(s) { return { ...s, pressed: true }; }

// What counts toward the week: every solved day, plus the first missed day. Later misses only delay the reward.
export const shown = (s) => { let m = 0; return s.run.filter((d) => d === 'S' || ++m <= OOPS); };
const earned = (run) => shown({ run }).length >= WEEK;

// A solved case counts once, on the day it was released.
export function solveToday(s, result) {
  if (s.today) return s;
  const run = [...s.run, 'S'];
  return { ...s, today: result, mid: null, carry: false, next: s.next + 1, run, points: s.points + result.total, ready: s.ready || earned(run) };
}

// Has she actually made a move in today's case (not just opened it)?
const begun = (s) => {
  const g = s.mid && s.mid.day === s.day ? s.mid.g : null;
  if (!g || !FAMILIES[g.ci]) return false;
  return g.phase > 0 || g.checks > 0 || (g.bank || []).length < 9 - FAMILIES[g.ci].given.length;
};

// Midnight. A day with no solve is a miss, but only once a run has started. Solved days are never taken away.
// Two days are never a miss:
//  - she was in the middle of the case at midnight. The press and the half-played board carry into the new day,
//    once, and solving it there counts as the new day's case. If she lets a second midnight pass, that one counts.
//  - every case so far has been played. There was nothing for her to solve, so the week just waits.
export function nextDay(s) {
  let { run, ready } = s;
  const carry = !s.today && s.pressed && !s.carry && begun(s);
  if (!s.today && !carry && !allPlayed(s) && run.length && !ready) { run = [...run, 'M']; ready = earned(run); }
  const day = s.day + 1;
  return { ...s, day, pressed: carry, carry, today: null, free: null, mid: carry ? { ...s.mid, day } : null, run, ready, stage: 'home' };
}

export function redeem(s, choice) {
  return { ...s, ready: false, run: [], points: 0, rewards: [...s.rewards, { choice, day: s.day }], stage: 'redeemed' };
}
