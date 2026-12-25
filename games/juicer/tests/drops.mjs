// Every way a finger can end a drag, with real touch events on a phone: node tests/drops.mjs. Needs `npx vite build` first.
// The rule being checked: a gesture that slices nothing always drops, once, where he aimed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const dist = path.resolve('dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(dist, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); }); }).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] }), errs = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(`http://localhost:${server.address().port}/`);
const tap = (name) => p.getByRole('button', { name, exact: true }).first().tap();
await tap('Press the juice button'); await tap('Open the email'); await p.locator('.phone').first().locator('.inbox button').first().tap(); await tap('Make my juice'); await tap('Pick everything'); await tap('Start the press');
await p.waitForSelector('canvas'); await p.waitForTimeout(500);
const g = (f) => p.evaluate((f) => new Function('g', 'return ' + f)(document.querySelector('canvas').press), f);
const box = await p.locator('canvas').boundingBox(), k = box.width / 360;
const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: box.x + x * k, y: box.y + y * k }] });
// path: [x, y, ms to get there], one touch event about every 12 ms
const drag = async ([x0, y0], legs, end = 'touchEnd') => {
  let x = x0, y = y0, t = Date.now(); await send('touchStart', x, y);
  for (const [x1, y1, ms] of legs) { const t0 = t, xs = x, ys = y; while (t - t0 < ms) { await p.waitForTimeout(10); t = Date.now(); const f = Math.min(1, (t - t0) / ms); x = xs + (x1 - xs) * f; y = ys + (y1 - ys) * f; await send('touchMove', x, y); } }
  await send(end);
};
const clean = async (setup = '0') => { await p.waitForTimeout(480); await g(`(g.nextFly = g.nextThief = 1e9, g.flyers.length = 0, g.thieves.length = 0, g.press = 140, g.odds = 0, g.begun = true, g.now = { kind: 'beet', lvl: 0 }, g.poured.length = 0, g.fruit.slice().forEach((b) => g.remove(b)), ${setup})`); await p.waitForTimeout(60); };
const small = "g.fruit.filter((b) => b.lvl < 2 && !b.odd).map((b) => Math.round(b.position.x))";
// what: name; x: where it should drop (null = no drop); poured: how many pours it should make
const see = async (what, { x = null, poured = 0, near = 26 }) => {
  await p.waitForTimeout(90); const r = await g(`({ at: ${small}, poured: g.poured.length, stopped: g.stopped })`);
  if (r.stopped || r.poured !== poured || r.at.length !== (x === null ? 0 : 1) || (x !== null && Math.abs(r.at[0] - x) > near)) errs.push(`${what}: ${JSON.stringify(r)}, wanted ${x === null ? 'no drop' : 'one drop at ' + x} and ${poured} poured`);
};
const ripe = (x, y = 530) => `(g.add('beet', 2, ${x}, ${y}).leapt = 1e9)`;

await clean(); await drag([100, 400], [[260, 400, 700], [255, 540, 110]]); await see('drag, then swipe down', { x: 260 });
await clean(); await drag([100, 300], [[260, 300, 600], [120, 300, 500], [150, 500, 130]]); await see('side to side, then a slanted swipe down', { x: 120, near: 34 });
await clean(); await drag([60, 400], [[300, 400, 200]]); await see('let go in the middle of a fast drag', { x: 300 });
await clean(); await drag([60, 400], [[200, 400, 500], [300, 400, 80]]); await see('let go while speeding up', { x: 300 });
await clean(); await drag([180, 250], [[180, 520, 120]]); await see('a plain swipe down', { x: 180 });
await clean(); await drag([60, 400], [[250, 400, 600], [250, 400, 200]]); await see('stop, then let go', { x: 250 });
await clean(); await drag([60, 400], [[250, 400, 500], [250, 640, 140]], 'touchCancel'); await see('swiped off the bottom of the screen', { x: 250 });
await clean(); await send('touchStart', 200, 400); await send('touchEnd'); await see('a tap', { x: 200 });
// the bare table beside or below the crate counts too
const t = await p.locator('.table').boundingBox(), under = (t.y + t.height - box.y) / k - 3, over = (t.y - box.y) / k + 3; console.log('table reaches from', Math.round(over), 'to', Math.round(under), 'of 0 to 600');
await clean(); await drag([120, over], [[220, over, 500]]); await see('started at the top edge', { x: 220 });
await clean(); await drag([120, under], [[220, under, 500]]); await see('started at the bottom edge', { x: 220 });
await clean(ripe(90)); await p.waitForTimeout(250); await drag([90, 530], [[250, 520, 900]]); await see('dragged slowly off a ripe one', { x: 250 });
await clean(ripe(250)); await p.waitForTimeout(250); await drag([90, 380], [[250, 380, 600], [250, 560, 120]]); await see('aimed, then swiped down through a ripe one', { x: 250, poured: 1 });
await clean("g.flyers.push({ type: 'cayenne', x: 250, y: 430, vx: 0, vy: -0.6, a: 0, va: 0 })"); await drag([190, 330], [[250, 330, 300], [250, 560, 90]]); await see('aimed, then swiped down past the cayenne', { x: 250 });
await clean(ripe(180)); await p.waitForTimeout(250); await drag([60, 540], [[310, 520, 130]]); await see('a fast swipe slices and drops nothing', { poured: 1 });
await clean(ripe(180)); await p.waitForTimeout(250); await send('touchStart', 180, 530); await send('touchEnd'); await see('a tap on a ripe one', { poured: 1 });
await clean(ripe(180)); await p.waitForTimeout(250); await drag([170, 520], [[230, 545, 90]]); await see('a short stroke on a ripe one', { poured: 1 });
// two quick drops: the second waits its turn instead of vanishing
await clean(); await send('touchStart', 80, 400); await send('touchEnd'); await p.waitForTimeout(120); await send('touchStart', 280, 400); await send('touchEnd'); await p.waitForTimeout(700);
const two = await g("g.fruit.map((b) => Math.round(b.position.x)).sort((a, b) => a - b)"); if (two.length !== 2 || Math.abs(two[0] - 80) > 26 || Math.abs(two[1] - 280) > 26) errs.push(`two quick taps dropped at ${two}`);
await browser.close(); server.close(); console.log(errs.length ? errs.join('\n') : 'drops: ok'); process.exit(errs.length ? 1 : 0);
