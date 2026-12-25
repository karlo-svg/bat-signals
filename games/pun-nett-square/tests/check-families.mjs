// Proves every puzzle has exactly one solution, and that the data follows the house rules.
import { FAMILIES } from '../src/families.js';

const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
let bad = 0;
const fail = (id, msg) => { bad++; console.log(`FAIL ${id}: ${msg}`); };

FAMILIES.forEach((f, n) => {
  const fits = (w, cell) => {
    const a = f.also[f.words[w]] || {};
    return (Math.floor(w / 3) === Math.floor(cell / 3) || (a.r || []).includes(Math.floor(cell / 3))) &&
           (w % 3 === cell % 3 || (a.c || []).includes(cell % 3));
  };
  const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !f.given.includes(i));
  const solutions = perms(free).filter((p) => p.every((w, i) => fits(w, free[i]))).length;
  if (solutions !== 1) fail(f.id, `${solutions} solutions`);
  if (new Set(f.words).size !== 9) fail(f.id, 'repeated word');
  if (f.given.includes(f.imp)) fail(f.id, 'impostor is a given square');
  if (f.lanes.filter((l) => l.real).length !== 1) fail(f.id, 'needs exactly one real family');
  f.lanes.forEach((l) => { if (l.callback && l.callback > n) fail(f.id, 'callback points to a later case'); });
  if (n && FAMILIES[n - 1].imp === f.imp) fail(f.id, 'impostor in the same square as the previous case');
  console.log(`case ${n + 1} ${f.id}: 1 solution with ${f.given.length} given, impostor square ${f.imp}`);
});

const seen = {};
FAMILIES.forEach((f, n) => f.words.forEach((w) => { (seen[w] ||= []).push(n + 1); }));
Object.entries(seen).filter(([, c]) => c.length > 1).forEach(([w, c]) => fail('set', `${w} is used in cases ${c}`));

console.log(bad ? `${bad} problem(s)` : 'All families pass.');
process.exit(bad ? 1 : 0);
