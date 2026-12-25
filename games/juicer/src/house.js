// The house menu, and how a freestyle glass gets its name and recipe. Amounts count pours (see fruit.js).
import { FRUIT, ODD } from './fruit.js';

export const POURS = 5; // slices that fill the glass

export const MENU = [
  { id: 'red', name: 'House Red', items: { beet: 1, apple: 2, carrot: 2 }, ginger: true, line: 'The usual. Stains everything it loves.' },
  { id: 'dracula', name: 'The Dracula', items: { pomegranate: 1, beet: 1, apple: 1 }, line: 'Looks like evidence.' },
  { id: 'green', name: 'Green Flag', items: { celery: 2, apple: 2 }, ginger: true, line: 'For when you want credit for being healthy.' },
  { id: 'sunset', name: 'Sunset', items: { carrot: 3, nectarine: 2, apple: 1 }, ginger: true, line: 'Summer, if you squint.' },
  { id: 'twist', name: 'Pluot Twist', items: { pluot: 3, apple: 1, carrot: 1 }, line: 'Nobody saw it coming.' },
  { id: 'plum', name: 'Plum Job', items: { plum: 3, pomegranate: 1, apple: 1 }, line: 'Very cushy.' },
  { id: 'drop', name: 'Beet Drop', items: { beet: 1, pomegranate: 1, nectarine: 2 }, line: 'Wait for it.' },
];

const FIRST = { beet: 'Blood', apple: 'Crisp', carrot: 'Night Vision', celery: 'Crunchy', pomegranate: 'Jeweled', nectarine: 'Sunburnt', plum: 'Purple', pluot: 'Designer', orange: 'Squinting', pineapple: 'Prickly', cucumber: 'Chilled', watermelon: 'Sloppy', lemon: 'Bitter' };
const LAST = { beet: 'Crime Scene', apple: 'Core Values', carrot: 'Eye Exam', celery: 'Detox Threat', pomegranate: 'Seed Money', nectarine: 'Stone Cold', plum: 'Plumbing Issue', pluot: 'Love Child', orange: 'Pulp Fiction', pineapple: 'Pizza Debate', cucumber: 'Spa Day', watermelon: 'Picnic', lemon: 'Lawsuit' };

const ratio = (items) => { const t = Object.values(items).reduce((a, b) => a + b, 0); return Object.keys(items).sort().map((k) => k + (items[k] / t).toFixed(2)).join(); };

export function nameGlass(items) {
  const same = MENU.find((m) => ratio(m.items) === ratio(items));
  if (same) return same.name;
  const top = Object.keys(items).sort((a, b) => items[b] - items[a] || a.localeCompare(b));
  if (top.length === 1) return 'Nothing But ' + FRUIT[top[0]].label;
  return `${FIRST[top[0]] || 'Mystery'} ${LAST[top[1]] || FRUIT[top[1]].label + ' Situation'}`;
}

// When the press wins, the juice is named after the worst thing that fell in: junk first, then food he never picked.
export function nameCrushed(extras) {
  const [id] = Object.keys(extras).sort((a, b) => !!ODD[b]?.junk - !!ODD[a]?.junk || extras[b] - extras[a]);
  return `${id ? ODD[id]?.name || FRUIT[id].label.replace(/s$/, '') : 'Everything'} Juice`;
}

export const poursIn = (items) => Object.values(items).reduce((a, b) => a + b, 0);

export function warning(items, ginger) {
  if (items.beet >= 3) return 'That is a lot of beet. Do not panic tomorrow.';
  if (items.celery >= 3) return 'This is mostly celery. You did this to yourself.';
  if (Object.keys(items).length === 1) return 'One ingredient. Bold. Lonely.';
  if (ginger) return 'A little ginger. Not one bit more.';
  if (Object.keys(items).length >= 4) return 'Everything in the fridge, basically.';
  return 'Honestly? Sounds good.';
}

const fraction = (n, by) => { const whole = Math.floor(n / by), part = (n % by) / by; const f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[part] || ''; return (whole || '') + f; };
export function amount(id, n) {
  if (ODD[id]) return n === 1 ? ODD[id].label.toLowerCase() : `${n} ${ODD[id].many}`;
  const f = FRUIT[id];
  if (n === 1) return f.one;
  if (f.half || f.quarter) { const by = f.half ? 2 : 4; return `${n === 2 && by === 4 ? 'half a' : fraction(n, by)} ${n > by ? f.many : f.single}`; }
  return `${n * (f.each || 1)} ${f.many}`;
}
export const recipe = (o) => [...Object.entries(o.items).sort((a, b) => b[1] - a[1]).map(([k, n]) => amount(k, n)), ...(o.ginger ? ['a small coin of ginger'] : [])];
export const needs = (o) => [...Object.keys(o.items), ...(o.ginger ? ['ginger'] : [])];
