// Game rules, kept apart from the screen so they can be read and tested on their own.
import { FAMILIES } from './families.js';

export const PHASE = { SORT: 0, ACCUSE: 1, TEST: 2, CLOSED: 3 };

// A fixed shuffle, so everyone meets each case's word bank in the same order.
function shuffled(list, seed) {
  const a = list.slice();
  let x = seed * 7919 + 13;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(ci) {
  const fam = FAMILIES[ci];
  const at = Array(9).fill(null);
  fam.given.forEach((i) => { at[i] = i; });
  const loose = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !fam.given.includes(i));
  return { ci, at, bank: shuffled(loose, ci + 1), marks: {}, sel: null, checks: 0, misses: 0, hints: 0, pick: [], was: {}, act: 0, last: null, phase: PHASE.SORT, tried: [], verdict: 0, say: null };
}

// marks[i]: 3 right square, 1 right row only, 2 right column only, 0 neither.
export const isLocked = (g, i) => FAMILIES[g.ci].given.includes(i) || g.marks[i] === 3;

// Move a word. from is { w } for a word in the bank or { c } for a square; to is a square or 'bank'.
export function place(g, from, to) {
  const fam = FAMILIES[g.ci];
  const n = { ...g, at: g.at.slice(), bank: g.bank.slice(), marks: { ...g.marks }, was: { ...g.was }, sel: null };
  // Remember what a checked tile scored before it was moved, so it can show "moved" and not go blank.
  const note = (cell) => { const m = g.marks[cell], w = g.at[cell]; if (w !== null && m !== undefined && m !== 3) n.was[w] = m; };
  if (from.c !== undefined && from.c !== to) note(from.c);
  if (to !== 'bank' && !isLocked(g, to) && !(from.c !== undefined && from.c === to)) note(to);
  if (to === 'bank') {
    if (from.c === undefined) return n;
    n.bank.push(n.at[from.c]); n.at[from.c] = null; delete n.marks[from.c];
    return { ...n, say: 'Back in the bank.' };
  }
  if (isLocked(g, to)) return { ...n, say: `${fam.words[g.at[to]]} is already right. It stays put.` };
  const there = n.at[to];
  if (from.c !== undefined) {
    if (from.c === to) return n;
    n.at[to] = n.at[from.c]; n.at[from.c] = there; delete n.marks[from.c];
  } else {
    n.bank = n.bank.filter((w) => w !== from.w);
    n.at[to] = from.w;
    if (there !== null) n.bank.push(there);
  }
  delete n.marks[to];
  const left = n.bank.length;
  return { ...n, say: left ? `${left} ${left === 1 ? 'word' : 'words'} left to place.` : 'All placed. Press Check.' };
}

export function check(g) {
  if (g.bank.length) return { ...g, say: `Place every word first. ${g.bank.length} still in the bank.` };
  const fam = FAMILIES[g.ci];
  const marks = {};
  let right = 0;
  g.at.forEach((w, i) => {
    if (fam.given.includes(i)) return;
    const row = Math.floor(w / 3) === Math.floor(i / 3), col = w % 3 === i % 3;
    marks[i] = (row ? 1 : 0) + (col ? 2 : 0);
    if (row && col) right++;
  });
  const total = 9 - fam.given.length;
  if (right === total) {
    return { ...g, marks, was: {}, sel: null, checks: g.checks + 1, phase: PHASE.ACCUSE,
      say: 'Solved. Meet the parents. But one kid only SOUNDS like they belong to their column. Tap the impostor.' };
  }
  return { ...g, marks, was: {}, sel: null, checks: g.checks + 1,
    say: `${right} of ${total} in the right square. Green stays. Yellow and orange are half right. They wiggle the way they need to move. Tiles you move turn dashed until the next check.` };
}

export function accuse(g, i) {
  const fam = FAMILIES[g.ci];
  const w = g.at[i];
  if (w !== fam.imp) {
    return { ...g, misses: g.misses + 1, shake: i + ':' + (g.misses + 1),
      say: `${fam.words[w]} is legit: ${fam.rows[Math.floor(i / 3)]} and ${fam.cols[i % 3]} both check out. Who else?` };
  }
  return { ...g, phase: PHASE.TEST, act: 0, say: null };
}

// ----- hints: a picture of the pun under six cover pieces, lifted in a fixed mixed-up order -----
export const PIECES = 6;
export const hintOrder = (ci) => shuffled([0, 1, 2, 3, 4, 5], ci + 5);
export const takeHint = (g) => (g.phase === PHASE.ACCUSE && g.hints < PIECES ? { ...g, hints: g.hints + 1, say: 'One piece lifted. It cost 5 points.' } : g);

// After the impostor is found the ending plays in three acts: 0 the column steps out, 1 the DNA result, 2 the sibling hunt.
export const nextAct = (g) => (g.phase === PHASE.TEST && g.act < 2 ? { ...g, act: g.act + 1, say: null } : g);

// ----- the paternity test: nine loose words, pick the three that share the impostor's secret -----
export function cousins(ci) { return shuffled(FAMILIES[ci].lanes.flatMap((l) => l.words), ci + 31); }
const laneOf = (fam, word) => fam.lanes.findIndex((l) => l.words.includes(word));

export function togglePick(g, word) {
  if (g.phase !== PHASE.TEST || g.act !== 2 || g.tried.includes(laneOf(FAMILIES[g.ci], word))) return g;
  if (g.pick.includes(word)) return { ...g, pick: g.pick.filter((w) => w !== word) };
  if (g.pick.length === 3) return { ...g, say: 'Three is the limit. Tap one to drop it first.' };
  return { ...g, pick: [...g.pick, word] };
}

export function testFamily(g) {
  const fam = FAMILIES[g.ci], kid = fam.words[fam.imp];
  if (g.pick.length < 3) return { ...g, say: `The kit needs three samples. ${3 - g.pick.length} to go.` };
  const lanes = g.pick.map((w) => laneOf(fam, w));
  const real = fam.lanes.findIndex((l) => l.real);
  const match = lanes.filter((k) => k === real).length;
  if (match === 3) return { ...g, phase: PHASE.CLOSED, pick: [], verdict: (g.checks + g.misses + g.ci) % 3, say: null };
  if (lanes.every((k) => k === lanes[0])) {
    return { ...g, misses: g.misses + 1, tried: [...g.tried, lanes[0]], pick: [], last: 0, say: `Those three are a family, but not ${kid}’s. ${fam.lanes[lanes[0]].why}` };
  }
  return { ...g, misses: g.misses + 1, pick: [], last: match, say: `${match} of those 3 ${match === 1 ? 'matches' : 'match'} ${kid}. Try another three.` };
}

// 100 for a clean case. Extra checks, wrong guesses and hint pieces each cost a little. Never below 10.
export function score(g) {
  const lines = [
    ['Solved the case', 100],
    [`Extra checks (${Math.max(0, g.checks - 1)})`, -8 * Math.max(0, g.checks - 1)],
    [`Wrong guesses (${g.misses})`, -6 * g.misses],
    [`Picture pieces (${g.hints})`, -5 * g.hints],
  ];
  const total = Math.max(10, lines.reduce((s, l) => s + l[1], 0));
  const rank = total === 100 ? 'Flawless' : total >= 80 ? 'Sharp' : total >= 60 ? 'Solid' : 'Got there';
  return { lines, total, rank };
}

// The playful closing line: who stepped out with whom.
export function verdict(g) {
  const fam = FAMILIES[g.ci];
  // Names are wrapped so the screen can draw them as tags: {r:row} {c:column} {f:family}.
  const mom = `{r:${fam.rows[Math.floor(fam.imp / 3)]}}`, dad = `{c:${fam.cols[fam.imp % 3]}}`;
  const real = `{f:${fam.lanes.find((l) => l.real).label}}`, kid = fam.words[fam.imp];
  return [
    `Scandal on the square: ${mom} has been seeing ${real} behind the back of ${dad}.`,
    `${dad} raised ${kid} as their own. ${mom} and ${real} have some explaining to do.`,
    `The results are in. ${mom} stepped out with ${real}, and ${dad} is the last to know.`,
  ][g.verdict];
}

// The sad beat: a thought for the parent who got left behind.
export function sadBeat(g) {
  const fam = FAMILIES[g.ci];
  const dad = `{c:${fam.cols[fam.imp % 3]}}`, kid = fam.words[fam.imp];
  return [
    `Poor ${dad}. ${kid}’s drawings are still on the fridge.`,
    `Spare a thought for ${dad}, who taught ${kid} everything.`,
    `Asked for a comment, ${dad} just looked at the empty square.`,
  ][(g.verdict + g.ci) % 3];
}
