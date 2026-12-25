// Everything that can go in the juicer: its picture, its juice colour, and how much one pour is.
// `one` / `many` describe a pour. `half: true` means one pour is half of the thing.
// `strength` is how hard its colour takes over the glass (beet wins every argument).
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100">${body}</svg>`;
const leaf = (x, y, r, c = '#3f8f3a') => `<path d="M${x} ${y}c4-14 16-17 26-14-2 11-13 18-26 14z" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`;
const shine = (x = 32, y = 38) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="12" transform="rotate(28 ${x} ${y})" fill="#fff" opacity=".45"/>`;
// A round fruit lit from the top left: base, shadow crescent on the lower right, highlight.
const ball = (base, dark, id) => `<clipPath id="${id}"><circle cx="50" cy="54" r="43"/></clipPath><circle cx="50" cy="54" r="43" fill="${dark}"/><circle cx="43" cy="47" r="43" fill="${base}" clip-path="url(#${id})"/>`;

export const FRUIT = {
  apple: { label: 'Apples', one: '1 apple', many: 'apples', juice: '#d3d84a', flesh: '#f6f3c4', strength: 0.6, buy: 'granny smith apples',
    svg: svg(`<path d="M50 20c0-8 3-13 9-17" stroke="#6b3d1e" stroke-width="5" fill="none" stroke-linecap="round"/>${leaf(56, 14, 8)}<path d="M50 22c-9-8-43-8-43 27 0 26 17 47 30 47 6 0 8-3 13-3s7 3 13 3c13 0 30-21 30-47 0-35-34-35-43-27z" fill="#6da32c"/><path d="M48 22C38 14 7 15 7 49c0 22 12 40 23 45 30 1 50-24 50-46 0-14-3-22-8-28-9-3-18-1-24 2z" fill="#8fc93a"/>${shine(27, 42)}`) },
  beet: { label: 'Beets', one: '1 beet', many: 'beets', juice: '#b01048', flesh: '#d8436f', strength: 6, buy: 'fresh beets',
    svg: svg(`<path d="M50 26C44 14 34 8 26 2M50 26C50 14 50 8 52 0M50 26c6-12 14-16 24-20" stroke="#c2255c" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M26 2c-10 0-14 8-10 14 8 2 14-4 10-14zM52 0c-8 4-8 14-1 17 8-3 8-13 1-17zM74 6c10-3 16 4 13 11-8 3-15-2-13-11z" fill="#3f8f3a"/><path d="M50 24c26 0 42 14 42 34 0 24-26 32-42 42C34 90 8 82 8 58c0-20 16-34 42-34z" fill="#7d0f3a"/><path d="M46 24c22 0 36 13 36 32 0 20-20 28-36 37C30 84 8 78 8 58c0-20 14-34 38-34z" fill="#a8164c"/>${shine(28, 48)}`) },
  carrot: { label: 'Carrots', one: '1 carrot', many: 'carrots', juice: '#f98a1c', flesh: '#ffb45c', strength: 1.3, buy: 'fresh carrots',
    svg: svg(`<path d="M50 22C42 12 34 8 28 3M50 22V1M50 22C58 12 66 8 72 3" stroke="#3f8f3a" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M50 18c26 0 38 10 38 26 0 24-24 54-38 54S12 68 12 44c0-16 12-26 38-26z" fill="#d9620b"/><path d="M46 18c24 0 33 10 33 25 0 22-19 47-31 54C34 95 12 67 12 44c0-16 11-26 34-26z" fill="#fb8b24"/><path d="M14 56h15M64 76h12M70 38h14M30 82h10" stroke="#c9560a" stroke-width="3.500" stroke-linecap="round"/>${shine(29, 38)}`) },
  celery: { label: 'Celery', one: '2 celery stalks', many: 'celery stalks', each: 2, juice: '#a9c95b', flesh: '#e6f2b8', strength: 0.5, buy: 'fresh celery',
    svg: svg(`<circle cx="24" cy="16" r="12" fill="#3f8f3a"/><circle cx="76" cy="16" r="12" fill="#357a31"/><circle cx="50" cy="12" r="13" fill="#4ba445"/><path d="M12 26c12-4 18-4 24 0h28c8-4 14-4 24 0 2 26-2 50-10 68-16 6-40 6-56 0C14 76 10 52 12 26z" fill="#8dbb48"/><path d="M12 26c12-4 18-4 24 0h22c4 26 2 50-4 72-12 1-22-1-32-4C14 76 10 52 12 26z" fill="#b5d86b"/><path d="M36 28c-2 24 0 46 4 68M63 28c2 24 0 46-4 68" stroke="#7aa63a" stroke-width="3.500" fill="none" stroke-linecap="round"/>${shine(24, 44)}`) },
  pomegranate: { label: 'Pomegranates', one: 'half a pomegranate', half: true, single: 'pomegranate', many: 'pomegranates', juice: '#c4122f', flesh: '#ff6b7d', strength: 4, buy: 'pomegranate',
    svg: svg(`<path d="M34 20L30 1l11 8 9-9 9 9 11-8-4 19z" fill="#b3261e"/>${ball('#e23b34', '#a81c22', 'pm')}<path d="M64 34c12 6 16 18 13 30" stroke="#ffb3a8" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>${shine(27, 44)}`) },
  nectarine: { label: 'Nectarines', one: '1 nectarine', many: 'nectarines', juice: '#f59a3c', flesh: '#ffd27a', strength: 1, buy: 'nectarines',
    svg: svg(`${leaf(52, 14, -6)}${ball('#ff9a3d', '#e0503a', 'nc')}<path d="M50 13c20 8 40 26 34 58-8 12-18 20-26 22 14-24 14-58-8-80z" fill="#e8473a" opacity=".75"/><path d="M50 13c-10 14-12 36-4 52" stroke="#c43a2c" stroke-width="3" fill="none" stroke-linecap="round"/>${shine(27, 44)}`) },
  plum: { label: 'Plums', one: '1 plum', many: 'plums', juice: '#8a2a78', flesh: '#f2b34a', strength: 4, buy: 'black plums',
    svg: svg(`<path d="M50 16c0-6 2-10 6-14" stroke="#6b3d1e" stroke-width="5" fill="none" stroke-linecap="round"/>${ball('#5b2a86', '#3a1660', 'pl')}<path d="M50 12c-12 16-14 38-4 56" stroke="#3a1660" stroke-width="3" fill="none" stroke-linecap="round"/>${shine(26, 44)}`) },
  pluot: { label: 'Pluots', one: '1 pluot', many: 'pluots', juice: '#d8503f', flesh: '#ff8f7a', strength: 2, buy: 'pluots',
    svg: svg(`${leaf(50, 14, 20)}${ball('#f2b63c', '#d47a2b', 'pt')}<g fill="#c0392b" clip-path="url(#pt)"><path d="M58 11c26 2 44 28 32 62-20-10-34-34-32-62z" opacity=".8"/><circle cx="30" cy="66" r="4"/><circle cx="44" cy="80" r="5"/><circle cx="20" cy="52" r="3"/><circle cx="60" cy="86" r="4"/><circle cx="52" cy="28" r="3"/><circle cx="38" cy="26" r="2.500"/></g>${shine(27, 42)}`) },
  orange: { label: 'Oranges', one: '1 orange', many: 'oranges', juice: '#ffa62b', flesh: '#ffd089', strength: 1, extra: true, buy: 'navel oranges',
    svg: svg(`${leaf(52, 13, 0)}${ball('#ffa62b', '#e07b10', 'og')}<g fill="#e07b10"><circle cx="66" cy="34" r="2"/><circle cx="74" cy="52" r="2"/><circle cx="62" cy="80" r="2"/><circle cx="36" cy="82" r="2"/></g>${shine(27, 44)}`) },
  pineapple: { label: 'Pineapple', one: 'a quarter pineapple', quarter: true, single: 'pineapple', many: 'pineapples', juice: '#f7cf3d', flesh: '#fff0a3', strength: 1, extra: true, buy: 'fresh pineapple',
    svg: svg(`<path d="M50 26L30 4l14 6L50 0l6 10 14-6z" fill="#3f8f3a"/>${ball('#f4bd2f', '#cf8a14', 'pa')}<path d="M16 36l50 58M38 18l52 58M84 36L34 94M62 18L12 74" stroke="#b9770f" stroke-width="3" opacity=".7"/>${shine(27, 44)}`) },
  cucumber: { label: 'Cucumber', one: 'half a cucumber', half: true, single: 'cucumber', many: 'cucumbers', juice: '#9ecb72', flesh: '#e4f5cc', strength: 0.8, extra: true, buy: 'english cucumber',
    svg: svg(`<rect x="8" y="10" width="84" height="88" rx="42" fill="#2c6b33"/><path d="M50 10c-24 0-42 18-42 44 0 22 14 38 30 42 26-6 40-40 32-82-6-3-12-4-20-4z" fill="#3f8f45"/><path d="M26 24v8M24 60v10M52 78v10M66 22v9M72 60v9" stroke="#8fd07a" stroke-width="4" stroke-linecap="round"/>${shine(26, 46)}`) },
  watermelon: { label: 'Watermelon', one: '1 slice of watermelon', many: 'slices of watermelon', juice: '#f25a5f', flesh: '#ff8d8f', strength: 1, extra: true, buy: 'mini watermelon',
    svg: svg(`${ball('#4ba445', '#2c7a35', 'wm')}<g clip-path="url(#wm)" stroke="#1f5c2a" stroke-width="8" fill="none"><path d="M30 6c-12 30-12 64 0 96M54 6c4 30 4 64 0 96M78 6c12 30 12 64 0 96"/></g>${shine(24, 42)}`) },
  lemon: { label: 'Lemons', one: 'half a lemon', half: true, single: 'lemon', many: 'lemons', juice: '#f7e04b', flesh: '#fff7b0', strength: 0.8, extra: true, buy: 'lemons',
    svg: svg(`<path d="M50 6c6 0 9 4 11 8 20 6 31 22 31 40s-12 34-31 39c-2 3-5 6-11 6s-9-3-11-6C20 88 8 72 8 54s11-34 31-40c2-4 5-8 11-8z" fill="#dcb414"/><path d="M48 7c5 0 8 4 9 8 16 6 24 20 24 36 0 20-14 36-36 43-22-3-37-20-37-40 0-18 11-34 31-40 2-4 5-7 9-7z" fill="#f9de3f"/>${shine(28, 44)}`) },
};

// Not merged, not poured by the glass: these fly past while he slices.
export const GINGER = svg(`<path d="M20 34c-8-14 8-24 17-14 6-14 25-11 24 4 16-6 30 8 20 21 14 6 13 25-2 26 0 16-18 22-27 11-9 14-30 9-29-7C6 78 0 62 11 53c-4-8 1-18 9-19z" fill="#a8743a"/><path d="M22 36c-7-12 7-21 15-12 6-12 21-9 20 4 13-4 24 6 16 17 11 6 9 20-3 21-1 13-15 17-22 8-8 11-24 7-23-6-12 2-17-10-8-18-3-7 0-13 5-14z" fill="#d9a560"/><path d="M34 44c8-4 14-4 20 0M30 58c10 4 18 4 28-1M62 36c4 2 6 5 7 9" stroke="#a8743a" stroke-width="3" fill="none" stroke-linecap="round"/>`);
export const CAYENNE = svg(`<path d="M74 24c2-8 8-14 16-16" stroke="#3f8f3a" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M58 22c10-8 24-4 27 6 6 34-24 66-73 66 26-12 34-46 46-72z" fill="#8f0f12"/><path d="M58 22c9-7 18-5 22 2 0 34-26 62-68 70 26-12 34-46 46-72z" fill="#e3201b"/><path d="M62 30c-5 18-13 34-24 46" stroke="#ff9a8f" stroke-width="4" fill="none" stroke-linecap="round"/>`);

// The thieves. Both face right.
export const RAT = svg(`<path d="M22 66C6 66 2 50 10 40" fill="none" stroke="#e58fa0" stroke-width="5" stroke-linecap="round"/><path d="M34 82l-6 8M66 82l6 8" stroke="#e58fa0" stroke-width="6" stroke-linecap="round"/><path d="M18 66c0-24 20-34 40-32 20 0 34 14 40 30-8 14-24 22-42 22-22 0-38-4-38-20z" fill="#6d6470"/><path d="M20 62c4-20 20-28 38-28 18 0 30 10 36 24-14-6-22-4-34 4-14 8-28 8-40 0z" fill="#8d8391"/><circle cx="62" cy="30" r="13" fill="#6d6470"/><circle cx="62" cy="31" r="8" fill="#e58fa0"/><circle cx="79" cy="54" r="5" fill="#fff"/><circle cx="80.500" cy="54" r="3" fill="#1d0a12"/><circle cx="97" cy="65" r="4" fill="#e58fa0"/><path d="M88 70l10 6M86 73l7 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M70 46l14 2" stroke="#1d0a12" stroke-width="4" stroke-linecap="round"/>`);
export const ROACH = svg(`<path d="M30 38L20 20M48 36l-2-20M62 38l8-18M30 64L20 82M48 66l-2 20M62 64l8 18" stroke="#4a1f0c" stroke-width="5" stroke-linecap="round"/><path d="M82 44c6-14 10-16 16-18M82 58c6 14 10 16 16 18" fill="none" stroke="#4a1f0c" stroke-width="3" stroke-linecap="round"/><ellipse cx="44" cy="51" rx="38" ry="20" fill="#7a3413"/><path d="M8 48c6-14 20-18 36-18 16 0 28 6 34 14-22-2-46-2-70 4z" fill="#a24c1d"/><path d="M8 51h62" stroke="#4a1f0c" stroke-width="3"/><circle cx="78" cy="51" r="13" fill="#5a260e"/><circle cx="82" cy="45" r="4.500" fill="#fff"/><circle cx="82" cy="57" r="4.500" fill="#fff"/><circle cx="83.500" cy="45" r="2.200" fill="#1d0a12"/><circle cx="83.500" cy="57" r="2.200" fill="#1d0a12"/>`);

// What ends up in the crate that nobody asked for. Never on an order, never in the fridge. The "!" keeps these apart from anything typed in by hand.
// Junk can't be cut at all. Food nobody wants in a juice can, and that is the trap.
export const ODD = {
  '!sock': { label: 'A sock', it: 'the sock', name: 'Sock', many: 'socks', junk: true, juice: '#f4e9ee',
    svg: svg(`<path d="M30 8h34v40c0 8 6 12 14 18 14 10 10 30-8 30-12 0-20-6-28-14C32 72 30 64 30 52z" fill="#f4e9ee"/><path d="M30 24h34v9H30zM30 40h34v8H30z" fill="#2f6fd0"/><path d="M58 94c-2-14 8-24 24-26 10 10 5 28-12 28-5 0-8 0-12-2z" fill="#2f6fd0"/><path d="M30 8h34v10H30z" fill="#dcc9d3"/><path d="M30 8h34v40c0 8 6 12 14 18 14 10 10 30-8 30-12 0-20-6-28-14C32 72 30 64 30 52z" fill="none" stroke="#3a0820" stroke-width="4" stroke-linejoin="round"/>`) },
  '!duck': { label: 'A rubber duck', it: 'the duck', name: 'Duck', many: 'rubber ducks', junk: true, juice: '#ffd83d',
    svg: svg(`<path d="M6 58c10 6 20 4 30-2 10-6 34-4 42 0 8-2 14-8 16-14 6 28-10 52-42 52C22 94 6 82 6 58z" fill="#ffd83d" stroke="#3a0820" stroke-width="4" stroke-linejoin="round"/><circle cx="62" cy="32" r="24" fill="#ffd83d" stroke="#3a0820" stroke-width="4"/><path d="M82 32c10-2 14 0 16 5-4 7-12 8-19 5z" fill="#f2711c" stroke="#3a0820" stroke-width="3" stroke-linejoin="round"/><circle cx="68" cy="27" r="4.500" fill="#3a0820"/><path d="M26 68c8 12 24 12 34 2" fill="none" stroke="#d9a50f" stroke-width="5" stroke-linecap="round"/>`) },
  '!clock': { label: 'An alarm clock', it: 'the alarm clock', name: 'Alarm Clock', many: 'alarm clocks', junk: true, juice: '#9adbe0',
    svg: svg(`<path d="M26 88l-8 10M74 88l8 10" stroke="#3a0820" stroke-width="7" stroke-linecap="round"/><circle cx="24" cy="18" r="13" fill="#35a7b0" stroke="#3a0820" stroke-width="4"/><circle cx="76" cy="18" r="13" fill="#35a7b0" stroke="#3a0820" stroke-width="4"/><circle cx="50" cy="55" r="40" fill="#35a7b0" stroke="#3a0820" stroke-width="4"/><circle cx="50" cy="55" r="29" fill="#fff"/><path d="M50 36v19l13 9" fill="none" stroke="#3a0820" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`) },
  '!onion': { label: 'An onion', it: 'the onion', name: 'Onion', many: 'onions', juice: '#e9dcc0', flesh: '#fbf6e6',
    svg: svg(`<path d="M44 20C42 12 40 6 36 1M50 20V0M56 20c2-8 5-13 9-18" stroke="#8a6a35" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M50 14c6 12 42 14 42 44 0 24-20 39-42 39S8 82 8 58c0-30 36-32 42-44z" fill="#b8823c"/><path d="M48 16c4 12 34 16 34 42 0 20-16 33-34 35C28 90 12 76 12 57c0-26 32-29 36-41z" fill="#dba85c"/><path d="M46 22C28 38 24 66 38 90M52 22c18 16 22 44 8 68" fill="none" stroke="#b8823c" stroke-width="3"/>${shine(24, 50)}`) },
  '!coconut': { label: 'A coconut', it: 'the coconut', name: 'Coconut', many: 'coconuts', juice: '#f3ece4', flesh: '#ffffff',
    svg: svg(`${ball('#7b4a2b', '#54301a', 'cc')}<path d="M24 24l-8-8M44 14l-2-10M66 16l6-9M82 32l10-5M14 48l-9 1M90 58l8 3" stroke="#54301a" stroke-width="4" stroke-linecap="round"/><g fill="#33190b"><circle cx="40" cy="28" r="4"/><circle cx="58" cy="28" r="4"/><circle cx="49" cy="38" r="4"/></g><path d="M20 62c4 10 8 16 14 20M74 74c4-4 7-9 8-15" stroke="#a56b42" stroke-width="3" fill="none" stroke-linecap="round"/>`) },
};

Object.setPrototypeOf(FRUIT, null); // so an ingredient typed as "constructor" is just a word

// Anything typed in by hand becomes a game piece too: a paper parcel with its first letters on it, in a colour of its own.
const PARCEL = [['#c99b66', '#a87a45'], ['#7fb2c9', '#5a8ea6'], ['#c9a0d6', '#a67ab5'], ['#e0a08a', '#bf7a62'], ['#a5b86c', '#83964b']];
export function learn(ids) {
  for (const id of ids) {
    if (FRUIT[id] || id === 'ginger') continue;
    const [base, dark] = PARCEL[[...id].reduce((a, c) => a + c.codePointAt(0), 0) % PARCEL.length];
    const tag = [...id].slice(0, 4).join('').toUpperCase().replace(/[&<>"']/g, '');
    FRUIT[id] = { custom: true, extra: true, label: id[0].toUpperCase() + id.slice(1), one: `a handful of ${id}`, many: `handfuls of ${id}`, juice: base, flesh: '#fff3dc', strength: 1, buy: id,
      svg: svg(`${ball(base, dark, 'pc')}<path d="M50 11v86M8 50h84" stroke="#fff3dc" stroke-width="5" opacity=".8"/><path d="M50 14c-6-14-24-12-18-2 4 6 12 4 18 2 6-14 24-12 18-2-4 6-12 4-18 2z" fill="#fff3dc"/><rect x="20" y="70" width="60" height="20" rx="4" fill="#fff"/><text x="50" y="85" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="15" fill="#3a0820">${tag}</text>`) };
  }
}

export const STAPLES = Object.keys(FRUIT).filter((k) => !FRUIT[k].extra);
export const EXTRAS = Object.keys(FRUIT).filter((k) => FRUIT[k].extra);
export const uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
export const nameOf = (id) => (id === 'ginger' ? 'Ginger' : FRUIT[id]?.label || id);
export const buyLink = (id) => 'https://www.amazon.com/s?k=' + encodeURIComponent(id === 'ginger' ? 'fresh ginger root' : FRUIT[id]?.buy || id);

// ---- colour ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
// Mixes like real juice, not like light: a dark, strong ingredient pulls the whole glass down with it.
export function juiceColor(items) {
  const sum = [0, 0, 0]; let w = 0;
  for (const [id, n] of Object.entries(items)) { const f = FRUIT[id]; if (!f) continue; const k = n * f.strength; w += k; rgb(f.juice).forEach((v, i) => { sum[i] += Math.log(Math.max(v, 12)) * k; }); }
  return w ? hex(sum.map((v) => Math.exp(v / w))) : '#ffc02e';
}
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const INK = '#3a0820';
// The page takes the colour of the drink, lightened only as far as dark text needs to stay easy to read.
export function ground(color) {
  for (let t = 0; t < 1; t += 0.04) { const c = mix(color, '#ffffff', t); if ((lum(c) + 0.05) / (lum(INK) + 0.05) >= 7) return c; }
  return '#ffffff';
}
