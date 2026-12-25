// The fruit game, drawn on one canvas. No React in here.
// Drop fruit into the crate; two of a kind merge and grow. The third size is ripe: it leaps, and a swipe slices it into the glass.
// Three things push back: the white press comes down like a clock, rats and cockroaches steal fruit, and cayenne flies past.
// Letting ripe fruit pile up is the gamble: slicing two or more in one swipe shoves the press back up.
// And some of what drops is not wanted. Junk only takes up room, and hitting it brings the press down. Grumpy fruit he didn't pick
// grows like the rest, but slicing it spills a pour. Only a thief gets rid of either, so some thieves are worth letting go.
import Matter from 'matter-js';
import { FRUIT, ODD, STAPLES, EXTRAS, GINGER, CAYENNE, RAT, ROACH, INK, juiceColor, mix, uri } from './fruit.js';
import { POURS } from './house.js';

const { Engine, Bodies, Body, Composite, Events } = Matter;
export const W = 360, H = 600;
const LIP = 126, FLOOR = 588, LEFT = 12, RIGHT = W - 12;
const TOP = 140, BOTTOM = 500, SECONDS = 65; // where the press starts, where it ends, how long that takes
const REACH = 74; // the strip under the press where fruit hangs
// Finger speeds, in game pixels per millisecond. Ripe fruit is easy to slice; anything that would cost him needs a swipe that means it.
const SWIPE = 0.6, FLICK = 0.9, HARD = 1.4, STAB = 0.3;
const R = [22, 32, 46];
const GLASS = { x: 274, y: 8, w: 70, h: 92 };
const TAU = Math.PI * 2;
const ODDS = 0.26, MOST = 5; // how often a drop is something unwanted, and how many can lie about at once
const look = (kind) => FRUIT[kind] || ODD[kind];
const the = (kind) => ODD[kind]?.it || `the ${FRUIT[kind].label.toLowerCase()}`;
const any = (list) => list[Math.floor(Math.random() * list.length)];

const cache = new Map();
function picture(svg) {
  if (!cache.has(svg)) { const im = new Image(); im.src = uri(svg); cache.set(svg, im); }
  return cache.get(svg);
}

export class Press {
  // on: { pour(kind, poured), spill(kind, lost, poured), ginger(), ruin(reason), crush(poured, sliced, extras), full(), drop(), say(text) }
  constructor(canvas, { crate, poured = [], ginger = false, goal = POURS, press = TOP, hasGinger = false, calm = false, on }) {
    Object.assign(this, { canvas, crate, on, calm, goal, hasGinger, gingerUsed: ginger, press, shown: press });
    this.ctx = canvas.getContext('2d');
    this.poured = [...poured];
    this.level = poured.length; // what the glass shows, easing toward poured.length
    this.engine = Engine.create({ gravity: { y: 1.15 } });
    const wall = { isStatic: true, friction: 0.2 };
    this.plate = Bodies.rectangle(W / 2, press - 12, W * 2, 40, wall);
    Composite.add(this.engine.world, [
      this.plate,
      Bodies.rectangle(W / 2, FLOOR + 40, W * 2, 80, wall),
      Bodies.rectangle(LEFT - 40, H / 2 - 200, 80, H * 3, wall),
      Bodies.rectangle(RIGHT + 40, H / 2 - 200, 80, H * 3, wall),
    ]);
    this.fruit = []; this.thieves = []; this.flyers = []; this.halves = []; this.drops = []; this.trail = []; this.pops = [];
    this.x = W / 2; this.wait = 0; this.time = 0; this.over = 0; this.shake = 0; this.stopped = false;
    this.nextFly = 9000; this.nextThief = 7000; this.path = []; this.swipe = 0;
    // This round's unwanted things: the junk, one food nobody juices, and one real fruit he left out.
    this.begun = false; this.idle = 0; // the clock and the pests wait for the first drop, so there is time to read
    this.odds = ODDS; this.picks = 0; this.met = new Set();
    const out = [...STAPLES, ...EXTRAS].filter((k) => !crate.includes(k));
    this.unwanted = [...Object.keys(ODD).filter((k) => ODD[k].junk), any(['!onion', '!coconut']), ...(out.length ? [any(out)] : [])];
    this.now = this.pick(); this.next = this.pick();
    // Start mid-crate, so there is something to match from the first drop.
    for (let i = 0; i < 8; i++) this.add(crate[i % crate.length], i < 4 ? 1 : 0, 50 + (i % 4) * 86, FLOOR - 40 - (i < 4 ? 0 : 74));
    const hit = (e) => e.pairs.forEach(({ bodyA, bodyB }) => this.merge(bodyA, bodyB));
    Events.on(this.engine, 'collisionStart', hit); Events.on(this.engine, 'collisionActive', hit);
    this.listen();
    this.size();
    let last = performance.now(), left = 0;
    const loop = (t) => {
      if (this.dead) return;
      left += Math.min(50, t - last); last = t;
      while (left >= 1000 / 60) { this.step(1000 / 60); left -= 1000 / 60; }
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); Engine.clear(this.engine); }

  // ---------- what drops next: usually something that can match what is already in the crate ----------
  pick() {
    this.picks++;
    // Never in the first few drops, never two in a row, never so many that the crate is lost.
    if (this.picks > 4 && !this.odd(this.next.kind) && this.fruit.filter((b) => b.odd).length < MOST && Math.random() < this.odds) { const kind = any(this.unwanted); return { kind, lvl: this.odd(kind) === 'junk' ? 1 : 0 }; }
    const singles = {};
    this.fruit.forEach((b) => { if (b.lvl < 2 && !b.odd) { const k = b.kind + b.lvl; singles[k] = singles[k] ? null : b; } });
    const open = Object.values(singles).filter(Boolean);
    if (open.length && Math.random() < Math.min(0.85, 0.45 + this.crate.length * 0.05)) { const b = open[Math.floor(Math.random() * open.length)]; return { kind: b.kind, lvl: b.lvl }; }
    return { kind: this.crate[Math.floor(Math.random() * this.crate.length)], lvl: Math.random() < 0.35 ? 1 : 0 };
  }

  // 'junk', 'stray' (food he didn't pick), or nothing for what he wants.
  odd(kind) { return ODD[kind]?.junk ? 'junk' : this.crate.includes(kind) ? '' : 'stray'; }

  add(kind, lvl, x, y) {
    const b = Bodies.circle(Math.max(LEFT + R[lvl], Math.min(RIGHT - R[lvl], x)), y, R[lvl], { restitution: 0.18, friction: 0.25, frictionAir: 0.004, density: 0.001 });
    Object.assign(b, { kind, lvl, odd: this.odd(kind), ripe: lvl === 2 && !this.odd(kind), born: this.time, grow: 0, blink: Math.random() * 4000 });
    Composite.add(this.engine.world, b); this.fruit.push(b);
    return b;
  }
  // Let go before the next fruit is ready and it waits its turn, so a quick hand never loses a drop.
  drop(x = this.x) {
    if (this.stopped) return;
    if (this.wait > 0) { this.queued = x; return; }
    this.queued = null; this.add(this.now.kind, this.now.lvl, x, this.held());
    this.now = this.next; this.next = this.pick(); this.wait = 420; this.begun = true; this.idle = 0; this.on.drop();
    // The first time each unwanted thing turns up, it is introduced.
    const { kind } = this.now, odd = this.odd(kind);
    if (odd && !this.met.has(kind)) {
      this.met.add(kind); this.pops.push({ x: this.x, y: this.press + 120, text: odd === 'junk' ? `${ODD[kind].label}?!` : 'You didn’t pick this', t: -700 });
      this.on.say(odd === 'junk' ? `${ODD[kind].label}. Drop it out of the way. Don’t hit it.` : `Nobody asked for ${the(kind)}. Don’t slice it.`);
    }
  }
  held() { return this.press + 10 + R[this.now.lvl]; }
  // The press gives ground when he slices, and a lot more when he slices several at once.
  shove(by) { this.press = Math.max(TOP, this.press - by); }
  remove(b) { Composite.remove(this.engine.world, b); this.fruit = this.fruit.filter((f) => f !== b); }

  merge(a, b) {
    if (a.gone || b.gone || !a.kind || a.kind !== b.kind || a.lvl !== b.lvl || a.lvl > 1 || this.stopped) return;
    a.gone = b.gone = true;
    queueMicrotask(() => {
      if (this.dead) return;
      const x = (a.position.x + b.position.x) / 2, y = (a.position.y + b.position.y) / 2;
      this.remove(a); this.remove(b);
      const c = this.add(a.kind, a.lvl + 1, x, y);
      this.burst(x, y, look(a.kind).juice, 6);
      if (c.odd) this.pops.push({ x, y, text: c.odd === 'junk' ? 'Great, a bigger one' : 'Grumpier', t: 0, dull: true });
      else if (c.ripe) { this.leap(c); this.pops.push({ x, y, text: 'Ripe!', t: 0 }); this.on.say(`${FRUIT[c.kind].label} ripe. Swipe fast through the ring.`); }
    });
  }
  // A ripe fruit jumps clear of the pile, so it can be sliced in the air.
  leap(b) {
    b.collisionFilter = { ...b.collisionFilter, mask: 0 }; b.air = true; b.leapt = this.time;
    const rise = Math.max(30, b.position.y - Math.max(270, this.press + REACH + 50));
    Body.setVelocity(b, { x: (W / 2 - b.position.x) / 70, y: -Math.sqrt(rise) * (this.calm ? 0.5 : 0.83) });
    Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.12);
  }

  // ---------- slicing ----------
  // `hard` is a swipe that means it. A quick aiming move is not punished for brushing past something unwanted.
  cut(x1, y1, x2, y2, hard = true) {
    if (this.stopped) return 0;
    let hits = 0;
    const near = (p, r) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / l)) : 0; return Math.hypot(p.x - x1 - dx * t, p.y - y1 - dy * t) < r; };
    const ang = Math.atan2(y2 - y1, x2 - x1);
    for (const t of this.thieves) if (!t.scared && near(t, 24)) { this.scare(t); hits++; }
    for (const f of [...this.flyers]) if (hard && near(f, 22)) { this.hitFlyer(f, ang); hits++; }
    if (this.stopped) return hits;
    for (const b of [...this.fruit]) {
      if (this.stopped) break;
      if (b.gone) continue;
      if (b.ripe) { if (near(b.position, R[2])) { this.slice(b, ang); hits++; } }
      else if (hard && b.odd === 'junk' && near(b.position, R[b.lvl] * 0.7)) { this.clang(b); hits++; }
      else if (hard && b.odd === 'stray' && b.lvl === 2 && near(b.position, R[2] * 0.7)) { this.spill(b, ang); hits++; }
    }
    return hits;
  }
  // A swipe that only crossed unripe fruit says why nothing happened.
  unripe() {
    const b = this.fruit.find((f) => f.lvl < 2 && !f.odd && this.path.some((p) => Math.hypot(p.x - f.position.x, p.y - f.position.y) < R[f.lvl]));
    if (b) { b.nudge = this.time; this.pops.push({ x: b.position.x, y: b.position.y - R[b.lvl], text: 'Not ripe', t: 0, dull: true }); }
  }
  // Junk can't be cut. It rings, and the press drops. Once per swipe for each piece.
  clang(b) {
    if (this.time - (b.rang ?? -1e9) < 700) return;
    b.rang = b.nudge = this.time; this.shove(-22); if (!this.calm) this.shake = 9; navigator.vibrate?.([20, 30, 20]);
    this.pops.push({ x: b.position.x, y: b.position.y - R[b.lvl], text: 'Clang! Press down', t: 0, dull: true });
    this.on.say(`You hit ${the(b.kind)}. The press dropped.`);
  }
  // Slicing food he didn't pick spoils the last pour. With nothing in the glass yet, the press drops instead.
  spill(b, ang) {
    b.gone = true; this.remove(b); const { x, y } = b.position, f = look(b.kind), lost = this.poured.pop();
    this.thieves.forEach((t) => { if (t.loot === b) this.scare(t); });
    this.split(f.svg, x, y, R[2], b.angle, ang, f.flesh); this.burst(x, y, f.juice, this.calm ? 6 : 18); if (!this.calm) this.shake = 12;
    if (lost) this.burst(GLASS.x + GLASS.w / 2, GLASS.y + 20, FRUIT[lost].juice, 14); else this.shove(-30);
    this.pops.push({ x, y, text: lost ? 'Yuck! Lost a pour' : 'Yuck! Press down', t: 0, dull: true });
    this.on.spill(b.kind, lost, [...this.poured]);
  }
  slice(b, ang) {
    b.gone = true; this.remove(b);
    this.thieves.forEach((t) => { if (t.loot === b) this.scare(t); });
    const { x, y } = b.position;
    this.split(FRUIT[b.kind].svg, x, y, R[2], b.angle, ang, FRUIT[b.kind].flesh);
    this.burst(x, y, FRUIT[b.kind].juice, this.calm ? 6 : 18);
    this.poured.push(b.kind); this.idle = 0;
    const spot = { x: GLASS.x + GLASS.w / 2, y: GLASS.y + 20 };
    for (let i = 0; i < 16; i++) this.drops.push({ x, y, x0: x, y0: y, to: spot, t: -i * 22, c: FRUIT[b.kind].juice, r: 5 - i * 0.15 });
    if (!this.calm) this.shake = 6;
    navigator.vibrate?.(18);
    this.swipe++;
    if (this.swipe > 1) { this.shove(60); this.pops.push({ x: W / 2, y: this.press + 130, text: this.swipe === 2 ? 'Double! Press up' : `${this.swipe} at once! Press up`, t: 0 }); } else this.shove(12);
    this.on.pour(b.kind, [...this.poured]);
    if (this.poured.length >= this.goal) { this.stopped = true; setTimeout(() => !this.dead && this.on.full(), 1500); }
  }
  hitFlyer(f, ang) {
    this.flyers = this.flyers.filter((x) => x !== f);
    this.split(f.type === 'ginger' ? GINGER : CAYENNE, f.x, f.y, 28, f.a, ang, f.type === 'ginger' ? '#f7e2a0' : '#ffb03a');
    this.burst(f.x, f.y, f.type === 'ginger' ? '#e9c46a' : '#ff3b1f', 16);
    if (f.type === 'ginger' && !this.gingerUsed) {
      this.gingerUsed = true; this.pops.push({ x: f.x, y: f.y, text: 'Zing! That’s enough', t: 0 }); this.on.ginger();
      return;
    }
    this.stopped = true; if (!this.calm) this.shake = 22; navigator.vibrate?.([40, 40, 120]);
    setTimeout(() => !this.dead && this.on.ruin(f.type), 900);
  }
  split(svg, x, y, r, a, ang, flesh) {
    for (const side of [-1, 1]) this.halves.push({ svg, x, y, r, a, cut: ang - a, side, flesh, vx: Math.cos(ang + side * Math.PI / 2) * 2.4, vy: Math.sin(ang + side * Math.PI / 2) * 2.4 - 2.5, va: side * 0.05, t: 0 });
  }
  burst(x, y, c, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 4; this.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: 0, c, r: 2 + Math.random() * 4 }); } }

  // ---------- thieves ----------
  // One runs in from a side, takes the nearest fruit worth having, and drags it off. A swipe or a tap scares it into letting go.
  thief(type = Math.random() < 0.5 ? 'rat' : 'roach') {
    const free = this.fruit.filter((b) => !b.gone && !b.air && !this.thieves.some((t) => t.loot === b || t.want === b));
    if (free.length < 3) return;
    const odd = free.filter((b) => b.odd), good = free.filter((b) => !b.odd), ripe = good.filter((b) => b.ripe), small = good.filter((b) => b.lvl === 0), pool = odd.length && (!good.length || Math.random() < 0.4) ? odd : type === 'rat' && ripe.length ? ripe : small.length ? small : good;
    const want = pool[Math.floor(Math.random() * pool.length)], side = want.position.x < W / 2 ? -1 : 1;
    this.thieves.push({ type, want, loot: null, side, face: -side, x: W / 2 + side * (W / 2 + 26), y: want.position.y - 10, t: 0 });
    const who = type === 'rat' ? 'A rat' : 'A cockroach';
    this.on.say(want.odd ? `${who} wants ${the(want.kind)}. Let it.` : `${who}! Swipe it before it gets away.`);
  }
  scare(t) {
    if (t.loot && !t.loot.gone) { t.loot.collisionFilter = { ...t.loot.collisionFilter, mask: 0xffffffff }; t.loot.taken = false; Body.setVelocity(t.loot, { x: -t.side * 2, y: -2 }); }
    t.loot = null; t.scared = true; t.vy = -5; t.face = t.side;
    this.pops.push({ x: t.x, y: t.y - 8, text: t.type === 'rat' ? 'Squeak!' : 'Scram!', t: 0 }); navigator.vibrate?.(12);
  }
  runThieves(dt) {
    for (const t of this.thieves) {
      t.t += dt;
      if (t.scared) { t.x += t.side * 5; t.y += t.vy; t.vy += 0.35; continue; }
      const fast = t.type === 'roach' ? 2.4 : 1.8;
      if (t.loot) {
        t.x += t.side * fast * 0.5; t.face = t.side;
        Body.setPosition(t.loot, { x: t.x - t.side * 24, y: t.y }); Body.setVelocity(t.loot, { x: 0, y: 0 });
        if (Math.abs(t.x - W / 2) > W / 2 + 50) {
          const { kind, odd } = t.loot; t.loot.gone = true; this.remove(t.loot); t.out = true;
          this.pops.push({ x: W / 2 + t.side * 120, y: t.y - 10, text: odd ? 'Good riddance!' : 'Stolen!', t: 0 }); this.on.say(odd ? `Gone, and good riddance to ${the(kind)}.` : `${t.type === 'rat' ? 'The rat' : 'The cockroach'} got away with ${FRUIT[kind].single ? 'a ' + FRUIT[kind].single : FRUIT[kind].one.replace(/^\d+ /, 'your ')}.`);
        }
        continue;
      }
      if (t.want.gone || t.want.air) { const next = this.fruit.filter((b) => !b.gone && !b.air && !b.taken); if (!next.length) { this.scare(t); continue; } t.want = next.reduce((a, b) => (Math.abs(b.position.x - t.x) < Math.abs(a.position.x - t.x) ? b : a)); }
      const dx = t.want.position.x - t.x, dy = t.want.position.y - t.y, d = Math.hypot(dx, dy);
      t.face = dx < 0 ? -1 : 1;
      if (d < 22) { t.loot = t.want; t.loot.taken = true; t.loot.collisionFilter = { ...t.loot.collisionFilter, mask: 0 }; } else { t.x += (dx / d) * fast; t.y += (dy / d) * fast; }
    }
    this.thieves = this.thieves.filter((t) => !t.out && t.y < H + 60);
  }
  // Time is up: everything still in the crate goes in the glass with what he sliced. Whatever he never wanted is kept apart,
  // so it shows up in the glass but nobody is asked to buy a sock.
  crush() {
    this.stopped = true; if (!this.calm) this.shake = 26; navigator.vibrate?.([30, 30, 160]);
    const tally = (kinds) => kinds.reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {}), left = this.fruit.filter((b) => !b.gone);
    const sliced = tally(this.poured), extras = tally(left.filter((b) => b.odd).map((b) => b.kind));
    this.poured.push(...left.filter((b) => !b.odd).map((b) => b.kind)); if (!this.poured.length) this.poured.push(this.crate[0]);
    [...this.fruit].forEach((b) => { this.burst(b.position.x, b.position.y, look(b.kind).juice, 5); b.gone = true; this.remove(b); });
    this.thieves.forEach((t) => { t.loot = null; t.scared = true; t.vy = -4; });
    this.press = this.crushTo = FLOOR - 24;
    this.pops.push({ x: W / 2, y: 330, text: 'WOMP WOMP', t: -1200 });
    this.sunk = Object.keys(extras).slice(0, 3); this.sunkAt = this.time; this.on.crush([...this.poured], sliced, extras);
    setTimeout(() => !this.dead && this.on.full(), 3000);
  }

  fly(type) {
    const s = Math.random() < 0.5 ? 1 : -1;
    this.flyers.push({ type, x: s > 0 ? -28 : W + 28, y: 470 + Math.random() * 50, vx: s * (2.3 + Math.random() * 0.6), vy: -Math.sqrt(2 * 0.13 * Math.max(60, 490 - Math.max(250, this.press + REACH + 40))), a: 0, va: s * 0.05 });
  }

  // ---------- one 60th of a second ----------
  step(dt) {
    this.time += dt;
    if (this.wait > 0) this.wait -= dt;
    if (this.wait <= 0 && this.queued != null) this.drop(this.queued);
    Engine.update(this.engine, dt);
    for (const b of this.fruit) {
      if (b.air && b.velocity.y > 0) { b.air = false; b.collisionFilter = { ...b.collisionFilter, mask: 0xffffffff }; }
      if (b.ripe && !b.air && !b.taken && !this.stopped && !this.calm && this.time - b.leapt > 6500) this.leap(b);
      if (b.position.y > H + 80) Body.setPosition(b, { x: W / 2, y: this.press + REACH });
    }
    // Nothing happening for a while: say what to do next.
    if (this.begun && !this.stopped && (this.idle += dt) > 7000) { this.idle = 0; this.on.say(this.fruit.some((b) => b.ripe) ? 'Swipe fast through the ringed fruit.' : 'Slide anywhere to aim. Let go or swipe down to drop.'); }
    // The clock. It ends when the press reaches the bottom, or sits on the pile for two seconds.
    if (!this.stopped && this.begun) {
      this.press = Math.min(BOTTOM, this.press + ((BOTTOM - TOP) / SECONDS) * (dt / 1000));
      const high = this.fruit.some((b) => !b.air && !b.taken && this.time - b.born > 1600 && b.position.y - R[b.lvl] < this.press + 40 && Math.abs(b.velocity.y) < 1);
      this.over = high ? this.over + dt : 0;
      if (this.over > 2200 || this.press >= BOTTOM) this.crush();
    }
    this.shown += (this.press - this.shown) * (this.crushTo ? 0.3 : 0.14);
    Body.setPosition(this.plate, { x: W / 2, y: this.shown - 12 });
    if (!this.stopped && this.begun && (this.nextThief -= dt) < 0) { if (this.thieves.length < 2) this.thief(); this.nextThief = 4200 + Math.random() * 3600; }
    this.runThieves(dt);
    if (!this.stopped && this.poured.length && (this.nextFly -= dt) < 0) {
      const g = this.hasGinger && Math.random() < 0.45;
      this.fly(g ? 'ginger' : 'cayenne'); this.nextFly = 8000 + Math.random() * 4500;
    }
    for (const f of this.flyers) { f.x += f.vx; f.y += f.vy; f.vy += 0.13; f.a += f.va; }
    this.flyers = this.flyers.filter((f) => f.y < H + 60);
    for (const h of this.halves) { h.t += dt; h.x += h.vx; h.y += h.vy; h.vy += 0.28; h.a += h.va; }
    this.halves = this.halves.filter((h) => h.y < H + 90);
    for (const d of this.drops) {
      d.t += dt;
      if (d.to) { const k = Math.max(0, Math.min(1, d.t / 620)), e = k * k * (3 - 2 * k); d.x = d.x0 + (d.to.x - d.x0) * e; d.y = d.y0 + (d.to.y - d.y0) * e - Math.sin(k * Math.PI) * 60; d.gone = k >= 1; }
      else { d.x += d.vx; d.y += d.vy; d.vy += 0.22; d.gone = d.t > 700; }
    }
    this.drops = this.drops.filter((d) => !d.gone);
    this.pops.forEach((p) => { p.t += dt; }); this.pops = this.pops.filter((p) => p.t < 1100);
    this.trail = this.trail.filter((p) => this.time - p.t < 140);
    this.level += (this.poured.length - this.level) * 0.045;
    this.shake *= 0.86;
  }

  // ---------- drawing ----------
  size() {
    const k = Math.min(2.5, Math.max(1, (this.canvas.clientWidth / W) * (window.devicePixelRatio || 1)));
    this.canvas.width = W * k; this.canvas.height = H * k; this.k = k;
  }
  draw() {
    const c = this.ctx, k = this.k;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    if (this.shake > 0.4) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    // the crate: back wall, slats, lip
    c.fillStyle = '#5c1033'; c.beginPath(); c.roundRect(2, LIP - 6, W - 4, H - LIP + 4, [10, 10, 20, 20]); c.fill();
    c.fillStyle = '#6f1a42'; for (let y = LIP + 6; y < FLOOR - 40; y += 66) { c.beginPath(); c.roundRect(LEFT, y, RIGHT - LEFT, 58, 6); c.fill(); }
    // where the held fruit will land
    if (!this.stopped) {
      c.strokeStyle = this.aiming ? '#fff' : 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.setLineDash([3, 9]); c.beginPath(); c.moveTo(this.x, this.held() + 30); c.lineTo(this.x, FLOOR); c.stroke(); c.setLineDash([]);
    }
    for (const b of this.fruit) {
      b.grow = Math.min(1, b.grow + 0.09);
      const pop = b.lvl && b.grow < 1 ? 1 + Math.sin(b.grow * Math.PI) * 0.22 : 1;
      const ripe = b.ripe, beat = ripe ? 1 + Math.sin(this.time / 130) * 0.025 : 1;
      if (ripe) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([10, 7]); c.lineDashOffset = -this.time / 40; c.beginPath(); c.arc(b.position.x, b.position.y, R[2] + 3, 0, TAU); c.stroke(); c.setLineDash([]); }
      const wob = b.nudge && this.time - b.nudge < 350 ? Math.sin((this.time - b.nudge) / 28) * 4 : 0;
      this.sprite(look(b.kind).svg, b.position.x + wob, b.position.y, R[b.lvl] * pop * beat, b.angle);
      if (b.odd !== 'junk') this.face(b.position.x + wob, b.position.y, R[b.lvl], b.angle, b.lvl, (this.time + b.blink) % 4000 < 130, !!b.odd);
    }
    // held and next
    if (!this.stopped) {
      const r = R[this.now.lvl], g = Math.max(0, this.wait) / 420;
      this.sprite(look(this.now.kind).svg, this.x, this.shown + 10 + r - g * 20, r * (1 - g * 0.7), 0);
      if (g === 0 && this.odd(this.now.kind) !== 'junk') this.face(this.x, this.shown + 10 + r, r, 0, this.now.lvl, false, !!this.odd(this.now.kind));
    }
    for (const t of this.thieves) {
      const hop = Math.sin(t.t / (t.type === 'roach' ? 26 : 55)) * 2.5; c.save(); c.translate(t.x, t.y + hop); c.scale(t.face, 1);
      this.sprite(t.type === 'rat' ? RAT : ROACH, 0, 0, t.type === 'rat' ? 30 : 23, t.scared ? t.t / 120 : 0); c.restore();
    }
    this.pressHead();
    for (const h of this.halves) this.half(h);
    for (const f of this.flyers) {
      this.sprite(f.type === 'ginger' ? GINGER : CAYENNE, f.x, f.y, 28, f.a);
      this.label(f.type === 'ginger' ? (this.gingerUsed ? 'No more ginger' : 'Ginger') : 'Cayenne', f.x, f.y + 44, f.type === 'ginger' ? '#ffe9b0' : '#ff5b45', f.type === 'ginger' ? INK : '#2b0008');
    }
    this.glass();
    for (const d of this.drops) { if (d.to && d.t < 0) continue; c.fillStyle = d.c; c.globalAlpha = d.to ? 1 : 1 - d.t / 700; c.beginPath(); c.arc(d.x, d.y, d.r, 0, TAU); c.fill(); } c.globalAlpha = 1;
    // the blade
    if (this.trail.length > 1) {
      c.lineCap = 'round'; c.strokeStyle = '#fff';
      for (let i = 1; i < this.trail.length; i++) { const a = this.trail[i - 1], b = this.trail[i]; c.lineWidth = 2 + 7 * (i / this.trail.length); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    }
    for (const p of this.pops) this.label(p.text, p.x, p.y - 30 - p.t * 0.03, p.dull ? '#5c1033' : '#fff', p.dull ? '#fff' : INK, p.dull ? 14 : 18);
    if (this.over > 400 && !this.stopped) this.label('It’s about to crush the lot', W / 2, this.shown + 60, '#fff', '#a3123f', 16);
  }
  // The white press: two rods from the top of the crate and a heavy bar. It blushes when time is short.
  pressHead() {
    const c = this.ctx, y = this.shown, late = !this.stopped && this.press > BOTTOM - 90;
    c.fillStyle = '#d9c3cc'; for (const x of [70, W - 86]) c.fillRect(x, LIP, 16, Math.max(0, y - LIP - 10));
    c.fillStyle = late && Math.sin(this.time / 110) > 0 ? '#ffc02e' : '#fff'; c.beginPath(); c.roundRect(LEFT - 2, y - 14, RIGHT - LEFT + 4, 20, 6); c.fill();
    c.fillStyle = 'rgba(58,8,32,.22)'; c.beginPath(); c.roundRect(LEFT - 2, y, RIGHT - LEFT + 4, 6, [0, 0, 6, 6]); c.fill();
  }
  sprite(svg, x, y, r, a) { const c = this.ctx, im = picture(svg); if (!im.complete || !im.naturalWidth || r <= 0) return; c.save(); c.translate(x, y); c.rotate(a); c.drawImage(im, -r * 1.1, -r * 1.14, r * 2.2, r * 2.2); c.restore(); }
  // Small ones doze, middle ones are cheerful, ripe ones know what is coming.
  // Fruit he didn't pick scowls at every size.
  face(x, y, r, a, lvl, blink, grumpy) {
    const c = this.ctx, u = r / 30; c.save(); c.translate(x, y); c.rotate(a); c.translate(0, r * 0.12);
    c.strokeStyle = c.fillStyle = INK; c.lineWidth = 2.6 * u; c.lineCap = 'round';
    if (grumpy) {
      c.lineWidth = 3.4 * u;
      for (const s of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 10 * u, 1 * u, 6.5 * u, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(s * 8.5 * u, 2 * u, 3 * u, 0, TAU); c.fill(); c.beginPath(); c.moveTo(s * 18 * u, -9 * u); c.lineTo(s * 4 * u, -2 * u); c.stroke(); }
      c.beginPath(); c.arc(0, 17 * u, 6 * u, Math.PI + 0.3, -0.3); c.stroke(); c.restore(); return;
    }
    if (lvl === 0 || blink) { for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 9 * u, 0, 3.6 * u, 0.2, Math.PI - 0.2); c.stroke(); } }
    else for (const s of [-1, 1]) {
      const e = lvl === 2 ? 6.4 : 4; if (lvl === 2) { c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 9 * u, 0, e * u, 0, TAU); c.fill(); c.fillStyle = INK; }
      c.beginPath(); c.arc(s * 9 * u, 0, (lvl === 2 ? 2.8 : e) * u, 0, TAU); c.fill();
    }
    c.beginPath();
    if (lvl === 2) { c.ellipse(0, 11 * u, 3.6 * u, 4.6 * u, 0, 0, TAU); c.fill(); } else if (lvl === 1) { c.arc(0, 5 * u, 5 * u, 0.3, Math.PI - 0.3); c.stroke(); }
    c.restore();
  }
  half(h) {
    const c = this.ctx, im = picture(h.svg); if (!im.complete) return;
    c.save(); c.translate(h.x, h.y); c.rotate(h.a + h.cut); c.beginPath(); c.rect(-h.r * 1.5, h.side > 0 ? 0 : -h.r * 1.5, h.r * 3, h.r * 1.5); c.clip();
    c.save(); c.rotate(-h.cut); c.drawImage(im, -h.r * 1.1, -h.r * 1.14, h.r * 2.2, h.r * 2.2); c.restore();
    c.fillStyle = h.flesh; c.beginPath(); c.ellipse(0, 0, h.r * 0.92, h.r * 0.3, 0, 0, TAU); c.fill(); c.restore();
  }
  label(text, x, y, bg, fg, size = 14) {
    const c = this.ctx; c.font = `700 ${size}px Figtree, sans-serif`; const w = c.measureText(text).width + 16; x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, x));
    c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - size * 0.8, w, size * 1.6, size); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
  }
  glass() {
    const c = this.ctx, { x, y, w, h } = GLASS, inset = 8, full = Math.min(1, this.level / this.goal);
    const shape = () => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - inset, y + h); c.quadraticCurveTo(x + w - inset - 2, y + h + 6, x + w - inset - 10, y + h + 6); c.lineTo(x + inset + 10, y + h + 6); c.quadraticCurveTo(x + inset + 2, y + h + 6, x + inset, y + h); c.closePath(); };
    c.save(); shape(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); c.clip();
    const items = {}; this.poured.forEach((p) => { items[p] = (items[p] || 0) + 1; });
    if (full > 0.01) {
      const col = juiceColor(items), top = y + h + 6 - (h - 6) * full, slosh = this.drops.some((d) => d.to) ? 3 : 1;
      c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h + 8);
      for (let i = 0; i <= w; i += 4) c.lineTo(x + i, top + Math.sin(this.time / 160 + i / 11) * slosh);
      c.lineTo(x + w, y + h + 8); c.fill();
      c.fillStyle = mix(col, '#ffffff', 0.35); c.fillRect(x + 12, top + 6, 6, h);
    }
    c.restore();
    // Whatever junk was in the crate drops in.
    (this.sunk || []).forEach((kind, i, all) => {
      const k = this.calm ? 1 : Math.max(0, Math.min(1, (this.time - this.sunkAt - i * 220) / 700)), up = Math.abs(Math.cos(k * k * Math.PI * 1.5)) * (1 - k) * 90, one = all.length === 1;
      if (k > 0) this.sprite(look(kind).svg, x + w / 2 + (one ? 0 : [-14, 14, 0][i]), y + (one ? 27 : [30, 26, 62][i]) - up, one ? 23 : 17, this.calm ? 0 : Math.sin(this.time / 260 + i) * 0.12);
    });
    c.strokeStyle = INK; c.lineWidth = 1.5; for (let i = 1; i < this.goal; i++) { const ty = y + h + 6 - ((h - 6) * i) / this.goal; c.beginPath(); c.moveTo(x + w - 18, ty); c.lineTo(x + w - 8, ty); c.stroke(); }
    c.lineWidth = 3.5; shape(); c.stroke();
  }

  // ---------- fingers, mouse and keys ----------
  target(p) { const near = (q, r) => Math.hypot(q.x - p.x, q.y - p.y) < r; return this.fruit.some((b) => b.ripe && near(b.position, R[2])) || this.thieves.some((t) => !t.scared && near(t, 34)); }
  // Where to drop: under the finger. After a flick down, the spot where the flick began, because a thumb drifts sideways on the way.
  spot() {
    const end = this.path.at(-1), late = this.path.filter((q) => end.at - q.at < 350), fall = end.y - Math.min(...late.map((q) => q.y));
    const turn = late.findLast((q) => end.y - q.y >= fall * 0.85);
    return fall > 30 && Math.abs(end.x - turn.x) < fall && fall / Math.max(8, end.at - turn.at) > 0.4 ? turn.x : end.x;
  }
  listen() {
    // The whole table listens, not only the crate, so a thumb that lands beside it still aims.
    const el = this.canvas, table = el.closest('.table') || el, at = (e) => { const b = el.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
    const aim = (x) => { const r = R[this.now.lvl]; this.x = Math.max(LEFT + r, Math.min(RIGHT - r, x)); };
    // One finger does two jobs. Every gesture that slices nothing ends in a drop, wherever and however fast it lets go.
    //   aim: moving carries the fruit. A fast swipe straight off that crosses something sliceable turns into a cut.
    //        Once he has been aiming slowly for a moment, though, it stays an aim: it can still slice ripe fruit in passing, never hurts him, and drops.
    //   touch: the finger landed on something sliceable. A tap or a stroke slices it; dragging off slowly is aiming after all.
    //   cut: slicing. The fruit goes back where it was and nothing drops.
    const speed = (now) => { const w = this.path.filter((q) => now - q.at < 60); if (w.length < 2) return 0; let d = 0; for (let i = 1; i < w.length; i++) d += Math.hypot(w[i].x - w[i - 1].x, w[i].y - w[i - 1].y); return d / Math.max(8, now - w[0].at); };
    const down = (e) => {
      if (e.target.closest('button, .ruined') || (this.mode && !e.isPrimary)) return;
      const p = { ...at(e), at: e.timeStamp }; try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      this.id = e.pointerId; this.mode = this.target(p) ? 'touch' : 'aim'; this.swipe = 0; this.path = [p]; this.moved = 0; this.slow = 0; this.was = this.x; this.trail = [];
      if (this.mode === 'aim') { this.aiming = true; aim(p.x); }
    };
    const move = (e) => {
      if (!this.mode) { if (e.pointerType === 'mouse' && !this.stopped && !e.target.closest('.ruined')) aim(at(e).x); return; }
      if (e.pointerId !== this.id) return;
      for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
        const p = { ...at(ev), at: ev.timeStamp }, last = this.path.at(-1), first = this.path[0]; this.moved += Math.hypot(p.x - last.x, p.y - last.y);
        this.path.push(p); if (this.path.length > 200) this.path.shift();
        const v = speed(p.at), fast = v > SWIPE;
        if (this.mode === 'touch') {
          if (this.moved > 12 && v > STAB) { this.mode = 'cut'; this.trail.push({ ...p, t: this.time }); this.cut(first.x, first.y, p.x, p.y); continue; }
          if (this.moved < 40 || p.at - first.at < 250) continue;
          this.mode = 'aim'; this.aiming = true; this.slow = 1e3;
        }
        if (this.mode === 'aim') { aim(p.x); if (!fast) { this.slow += Math.min(40, p.at - last.at); continue; } }
        this.trail.push({ ...p, t: this.time });
        // The first fast moment also covers the last instant before it, so the start of a swipe is never lost.
        const from = this.mode === 'aim' ? this.path.find((q) => p.at - q.at < 60) : last, aimed = this.mode === 'aim' && this.slow > 180;
        if (this.cut(from.x, from.y, p.x, p.y, this.mode === 'cut' || (v > HARD && !aimed)) && this.mode === 'aim' && !aimed) { this.mode = 'cut'; this.aiming = false; this.x = this.was; }
      }
    };
    const up = (e) => {
      if (!this.mode || e.pointerId !== this.id) return;
      const p = this.path.at(-1), { mode } = this;
      this.mode = null; this.aiming = false;
      if (mode === 'touch' && e.type === 'pointerup') { const a = this.moved < 8 ? { x: p.x - 2, y: p.y - 2 } : this.path[0]; this.cut(a.x, a.y, p.x, p.y); }
      // The phone can take the finger away mid-swipe, near the edge of the screen. If he was aiming, that is letting go too.
      if (mode === 'aim' && (e.type === 'pointerup' || this.moved > 16)) { if (this.slow < 180 && speed(e.timeStamp) > FLICK) this.unripe(); aim(this.spot()); this.drop(); }
    };
    const key = (e) => {
      if (e.key === 'ArrowLeft') aim(this.x - 14); else if (e.key === 'ArrowRight') aim(this.x + 14);
      else if (e.key === ' ' || e.key === 'ArrowDown') { if (!e.repeat) this.drop(); }
      else if (e.key === 'Backspace' || e.key === 's') { const t = this.thieves.find((x) => !x.scared); if (t) this.scare(t); }
      else if (e.key === 'Enter') { this.swipe = 0; const b = this.fruit.find((f) => f.ripe); if (b && !this.stopped) this.slice(b, -0.6); }
      else return;
      e.preventDefault();
    };
    const size = () => this.size();
    const add = (t, n, f) => { t.addEventListener(n, f); return () => t.removeEventListener(n, f); };
    this.off = [add(table, 'pointerdown', down), add(table, 'pointermove', move), add(table, 'pointerup', up), add(table, 'pointercancel', up), add(el, 'keydown', key), add(window, 'resize', size)];
  }
}
