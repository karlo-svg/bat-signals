// Plays the whole loop in a real browser, by mouse, at phone and desktop size. Runs the axe accessibility check on every screen.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const dist = path.resolve('dist'), shots = path.resolve('tests/shots');
fs.mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => {
  const f = path.join(dist, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); });
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const errs = [], only = process.argv[2];

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
for (const [name, width, height] of [['phone', 390, 844], ['small', 360, 640], ['desktop', 1280, 860], ['pane', 760, 800]]) {
  if (only && only !== name) continue;
  const wide = width >= 760, ctx = await browser.newContext({ viewport: { width, height } }), p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errs.push(`${name}: ${e}`));
  p.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errs.push(`${name}: ${m.text()}`));
  await p.goto(url); await p.waitForSelector('.plunger');
  const on = (w) => p.locator('.phone').nth(w === 'drinker' ? 0 : 1);
  const see = async (w) => { if (!wide) await p.locator('.switch button').nth(w === 'drinker' ? 0 : 1).click(); };
  const tab = async (w, t) => { await see(w); await on(w).locator('nav button', { hasText: t }).click(); };
  const btn = (w, t, exact = true) => on(w).getByRole('button', { name: t, exact });
  const check = async (id) => {
    await p.waitForTimeout(900); await p.screenshot({ path: path.join(shots, `${name}-${id}.png`) });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.view')].some((v) => v.scrollWidth > v.clientWidth + 1))) errs.push(`${name} ${id}: scrolls sideways`);
    await p.addScriptTag({ content: axe });
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }));
    r.violations.forEach((v) => errs.push(`${name} ${id}: axe ${v.id} x${v.nodes.length} ${v.nodes[0].html.slice(0, 110)} ${v.nodes[0].any[0]?.message || ''}`));
  };
  const expect = async (loc, what) => { try { await loc.first().waitFor({ timeout: 6000 }); } catch { errs.push(`${name}: never saw ${what}`); } };

  // One careful player: drops onto matches, swipes ripe fruit and thieves, avoids cayenne and a second ginger.
  const playGame = async (until = 99) => {
    const c = p.locator('canvas'), t0 = Date.now(), done = (drops) => ({ secs: (Date.now() - t0) / 1000, drops }); let drops = 0;
    while (Date.now() - t0 < 110000) {
      const g = await p.evaluate(() => { const e = document.querySelector('canvas'); if (!e) return null; const q = e.press, b = e.getBoundingClientRect(); return { b: { x: b.x, y: b.y, k: b.width / 360 }, stop: q.stopped, press: q.press, poured: q.poured.length, wait: q.wait, now: q.now, fruit: q.fruit.map((f) => ({ k: f.kind, l: f.lvl, ripe: f.ripe, x: f.position.x, y: f.position.y })), fly: q.flyers.map((f) => ({ x: f.x, y: f.y })), thief: q.thieves.filter((t) => t.loot && !t.loot.odd).map((t) => ({ x: t.x, y: t.y })) }; });
      if (!g || g.poured >= until) return done(drops);
      const at = (x, y) => [g.b.x + x * g.b.k, g.b.y + y * g.b.k], safe = (f) => f.y > g.press + 100 && f.x > 10 && f.x < 350 && !g.fly.some((q) => Math.hypot(q.x - f.x, q.y - f.y) < 130);
      if (g.stop) { await p.waitForTimeout(200); continue; }
      const hit = g.fruit.find((f) => f.ripe && safe(f)) || g.thief.find(safe);
      if (hit) { await p.mouse.move(...at(hit.x - 30, hit.y + 20)); await p.mouse.down(); await p.mouse.move(...at(hit.x + 30, hit.y - 20), { steps: 5 }); await p.mouse.up(); }
      else if (g.wait <= 0) { const m = g.fruit.filter((f) => f.k === g.now.kind && f.l === g.now.lvl).sort((a, b) => a.y - b.y)[0]; const x = m ? Math.max(20, Math.min(340, m.x)) : 40 + Math.random() * 280; const spot = [g.press + 20, 300, 420, 560].map((y) => [x, y]).find(([sx, sy]) => sy >= g.press + 20 && !g.fruit.some((f) => f.l === 2 && Math.hypot(f.x - sx, f.y - sy) < 50)) || [x, g.press + 20]; await p.mouse.move(...at(...spot)); await p.mouse.down(); await p.mouse.up(); drops++; }
      await p.waitForTimeout(60);
    }
    errs.push(`${name}: game not finished in 110 s`); return null;
  };

  // The gift itself is checked by hand-placed hazards, so luck cannot hide a bug.
  const calm = () => p.evaluate(() => { const g = document.querySelector('canvas').press; g.nextFly = g.nextThief = 1e9; g.flyers.length = 0; g.thieves.length = 0; g.press = 140; g.odds = 0; g.begun = true; });
  const swipe = async (x1, y1, x2, y2) => { const b = await p.locator('canvas').boundingBox(), k = b.width / 360; await p.mouse.move(b.x + x1 * k, b.y + y1 * k); await p.mouse.down(); await p.mouse.move(b.x + x2 * k, b.y + y2 * k, { steps: 3 }); await p.mouse.up(); };
  const g = (fn, a) => p.evaluate(([f, a]) => new Function('g', 'a', 'return ' + f)(document.querySelector('canvas').press, a), [fn, a]);
  const wipe = () => g('g.fruit.slice().forEach((b) => g.remove(b))');

  try {
    // 1. press, email, game. Before the press there is plenty to read and nothing to play.
    await tab('drinker', 'Juice'); await expect(p.getByRole('heading', { name: 'Press the button on the box' }), 'the closed page'); if (await on('drinker').getByRole('button', { name: /^(Start the press|Play for)/ }).count()) errs.push(`${name}: could play without a press`); await check('0-closed');
    await on('drinker').locator('.menu').scrollIntoViewIfNeeded(); await check('0-closed-menu'); await tab('maker', 'Juice desk'); await check('0-desk'); await tab('drinker', 'Button');
    await check('1-button');
    await btn('drinker', 'Press the juice button').click(); await btn('drinker', 'Open the email').click();
    await on('drinker').locator('.inbox button').first().click(); await check('2-email'); await btn('drinker', 'Make my juice').click();
    await check('3-start');
    // everything in the fridge can be picked, and what the maker types in shows up too
    await tab('maker', 'Juice desk'); await on('maker').locator('#stock').fill('Hay'); await btn('maker', 'Add').click(); await on('maker').locator('#stock').fill('habanero'); await btn('maker', 'Add').click(); await expect(p.getByText('and you know it'), 'the spice refusal for the maker');
    await on('maker').locator('.fridge').scrollIntoViewIfNeeded(); await check('3-stock');
    await see('drinker'); await btn('drinker', 'Pick everything').click(); const picked = await on('drinker').locator('.crate [aria-pressed=true]').count(); if (picked !== 7) errs.push(`${name}: picked ${picked} of 7`); await check('3-all');
    await btn('drinker', 'Start the press').click(); await expect(p.locator('.tip', { hasText: 'Slide anywhere to aim' }), 'the first instruction'); await p.waitForTimeout(1200); await check('4-game'); if ((await g('g.press')) !== 140) errs.push(`${name}: the clock ran before the first drop`);
    await g('g.drop()'); await expect(p.locator('.tip', { hasText: 'Two of a kind' }), 'the second instruction'); await p.waitForFunction(() => !document.querySelector('.tip')?.textContent.includes('Two of a kind'), null, { timeout: 6500 });

    // aiming works from anywhere: hover low in the crate, drag slowly, let go, and it drops where the finger was
    const spot = async (x, y) => { const b = await p.locator('canvas').boundingBox(); return [b.x + x * b.width / 360, b.y + y * b.width / 360]; };
    await calm(); await wipe(); await p.mouse.move(...await spot(90, 540)); if (Math.abs((await g('g.x')) - 90) > 3) errs.push(`${name}: hovering low did not aim`);
    await p.mouse.down(); for (let x = 90; x <= 250; x += 10) { await p.mouse.move(...await spot(x, 500)); await p.waitForTimeout(25); } await p.waitForTimeout(90); await p.mouse.up();
    const drop = await g('g.fruit.map((b) => b.position.x)'); if (drop.length !== 1 || Math.abs(drop[0] - 250) > 6) errs.push(`${name}: slow drag dropped at ${drop}`);
    await p.waitForTimeout(500); await p.mouse.move(...await spot(60, 400)); await p.mouse.down(); await p.mouse.up(); if ((await g('g.fruit.length')) !== 2) errs.push(`${name}: a tap did not drop`);
    // a slow drag across a ripe fruit or a cayenne never cuts it; a fast swipe cuts and never drops
    await p.waitForTimeout(500); await wipe(); await g("(g.add('beet', 2, 180, 530).leapt = 1e9)"); await p.waitForTimeout(300); await g("g.flyers.push({ type: 'cayenne', x: 180, y: 300, vx: 0, vy: -0.13, a: 0, va: 0 })");
    await p.mouse.move(...await spot(60, 300)); await p.mouse.down(); for (let x = 60; x <= 300; x += 8) { await g('g.flyers.forEach((f) => { f.y = 300; f.vy = 0; })'); await p.mouse.move(...await spot(x, 300)); await p.waitForTimeout(20); }
    if (await g('g.stopped')) errs.push(`${name}: aiming slowly cut the cayenne`); await g('(g.flyers.length = 0)'); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(500);
    const n1 = await g('g.fruit.length'); await swipe(70, 540, 300, 530); await p.waitForTimeout(100); if ((await g('g.poured.length')) !== 1 || (await g('g.fruit.length')) !== n1 - 1) errs.push(`${name}: fast swipe poured ${await g('g.poured.length')}, fruit ${n1} to ${await g('g.fruit.length')}`);
    await g("(g.poured.length = 0, g.level = 0, 8)"); await wipe(); await g("g.crate.forEach((k, i) => g.add(k, i % 2, 40 + i * 50, 540))"); await p.waitForTimeout(900);

    // a thief takes a fruit; a swipe makes it let go
    await calm(); await g("g.thief('rat')"); await p.waitForFunction(() => document.querySelector('canvas').press.thieves[0]?.loot, null, { timeout: 7000 });
    await p.screenshot({ path: path.join(shots, `${name}-4-rat.png`) }); const n0 = await g('g.fruit.length'); const th = await g('({ x: g.thieves[0].x, y: g.thieves[0].y })');
    await swipe(Math.max(5, th.x - 40), th.y - 20, Math.min(355, th.x + 40), th.y + 20); await p.waitForTimeout(900);
    if (await g('g.thieves.length') || (await g('g.fruit.length')) !== n0 || await g('g.fruit.some((b) => b.taken)')) errs.push(`${name}: the rat did not let go`);
    await g("g.thief('roach')"); await p.waitForFunction(() => !document.querySelector('canvas').press.thieves.length, null, { timeout: 9000 }); if ((await g('g.fruit.length')) !== n0 - 1) errs.push(`${name}: the cockroach stole ${n0 - (await g('g.fruit.length'))}`);

    // two in one swipe pushes the press back up
    await wipe(); await g("(g.press = 330, g.add('beet', 2, 110, 530), g.add('apple', 2, 240, 530), g.fruit.forEach((b) => { b.leapt = 1e9; }))"); await p.waitForTimeout(500);
    await swipe(50, 540, 310, 540); await p.waitForTimeout(100); const up = await g('g.press'); if (up > 270) errs.push(`${name}: double slice left the press at ${up}`); await p.waitForTimeout(900); await check('5-double');

    // with the press right on top of it, ripe fruit can still be sliced
    await wipe(); await g("(g.press = 470, g.add('beet', 2, 180, 540))"); await p.waitForTimeout(300); await swipe(150, 525, 230, 560); await p.waitForTimeout(700); if ((await g('g.poured.length')) !== 3) errs.push(`${name}: could not slice under a low press`); await calm();

    // unwanted things: junk rings and stays, grumpy fruit costs a pour, a slow drag or a tap touches neither, thieves take them away
    await wipe(); await g("(g.press = 200, g.add('!sock', 1, 90, 540), g.add('!duck', 1, 180, 540), g.add('!onion', 2, 280, 530))"); await p.waitForTimeout(500);
    const c0 = await g('g.press'); await swipe(40, 545, 130, 545); await p.waitForTimeout(60); const c1 = await g('({ press: g.press, n: g.fruit.length, poured: g.poured.length })');
    if (c1.press < c0 + 20 || c1.press > c0 + 30 || c1.n !== 3 || c1.poured !== 3) errs.push(`${name}: hitting a sock gave ${JSON.stringify(c1)} from ${c0}`); await check('5-junk');
    await p.mouse.move(...await spot(60, 535)); await p.mouse.down(); for (let x = 60; x <= 330; x += 8) { await p.mouse.move(...await spot(x, 535)); await p.waitForTimeout(20); } for (let x = 326; x >= 280; x -= 6) { await p.mouse.move(...await spot(x, 535)); await p.waitForTimeout(20); } await p.waitForTimeout(90); await p.mouse.up();
    const c2 = await g('({ n: g.fruit.length, poured: g.poured.length })'); if (c2.n !== 4 || c2.poured !== 3) errs.push(`${name}: aiming over junk gave ${JSON.stringify(c2)}`);
    await p.waitForTimeout(900); const on1 = await g("(({ x, y }) => ({ x, y }))(g.fruit.find((b) => b.kind === '!onion').position)"); await swipe(on1.x - 50, on1.y - 12, Math.min(355, on1.x + 60), on1.y + 12); await p.waitForTimeout(100); if ((await g('g.poured.length')) !== 2) errs.push(`${name}: slicing the onion left ${await g('g.poured.length')} pours`);
    await wipe(); await g("(g.add('!sock', 1, 60, 540), g.add('!sock', 1, 125, 540), g.add('!clock', 1, 300, 540), g.fruit.forEach((b) => { b.position.x > 90 && b.position.x < 200 && (b.force.x = -0.05); }))"); await p.waitForTimeout(1500);
    if (await g("g.fruit.some((b) => b.lvl === 2 && (b.ripe || b.air))")) errs.push(`${name}: a big sock became ripe`);
    await g("(g.add('!duck', 1, 200, 540), g.thief('roach'))"); const m0 = await g('g.fruit.length'); await p.waitForFunction(() => !document.querySelector('canvas').press.thieves.length, null, { timeout: 9000 }); if ((await g('g.fruit.length')) !== m0 - 1) errs.push(`${name}: the cockroach left the junk`);
    await wipe(); await g("g.add('beet', 2, 180, 540)"); await p.waitForTimeout(300); await swipe(120, 530, 240, 550); await p.waitForTimeout(700); await calm();

    // a reload keeps the glass
    await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('canvas'); const kept = await g('g.poured.length'); if (kept !== 3) errs.push(`${name}: reload kept ${kept} of 3`);

    // hazards: one ginger is fine, a second ruins it, cayenne ruins it
    const slash = async (type) => { await calm(); await wipe(); await g("g.flyers.push({ type: a, x: 180, y: 420, vx: 0, vy: -1, a: 0, va: 0 })", type); await swipe(120, 412, 240, 420); };
    await slash('ginger'); await p.waitForTimeout(1200); if (await p.locator('.ruined').count()) errs.push(`${name}: first ginger ruined it`);
    await slash('ginger'); await expect(p.getByText('Too much ginger'), 'ginger ruin'); await btn('drinker', 'Rinse and try again').click(); await p.waitForTimeout(400);
    await slash('cayenne'); await expect(p.getByText('You sliced the cayenne'), 'cayenne ruin'); await check('6-cayenne'); await btn('drinker', 'Rinse and try again').click(); await p.waitForTimeout(400);

    // time runs out: the press fills the glass itself, and that is the order
    await calm(); await g("(g.add('!sock', 1, 100, 540), g.add('beet', 2, 250, 530), g.press = 495)"); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(shots, `${name}-6-crush.png`) }); await expect(p.getByRole('heading', { name: 'Womp womp' }), 'the crushed order'); await expect(p.locator('.fell .flat li', { hasText: 'a sock' }), 'the sock in the glass'); await check('7-crushed');
    await btn('drinker', 'Pour it out and start over').click(); await expect(btn('drinker', 'Start the press'), 'a fresh start after pouring out'); await tab('maker', 'Email'); await on('maker').locator('.inbox button', { hasText: 'Juice request: Sock Juice' }).click(); await expect(on('maker').getByText('ran out of time'), 'the crushed email'); await check('7-crushed-email'); await tab('maker', 'Email'); await see('drinker');

    // a house juice, played for real with everything switched on
    await btn('drinker', 'Play for House Red').click(); await p.waitForTimeout(600); await check('7-house');
    console.log(name, 'full game:', await playGame()); await expect(p.getByText('There’s nothing else to press', { exact: false }), 'the order'); await check('8-waiting');

    // 2. missing ingredients, from the email
    await tab('maker', 'Email'); await on('maker').locator('.inbox button').first().click(); await check('9-maker-email');
    await btn('maker', 'Missing ingredients').click(); await btn('maker', 'Send', false).click(); await expect(p.getByText('Select what you are out of'), 'the empty-list message');
    await on('maker').locator('.outlist input').first().check(); await check('10-missing'); await btn('maker', 'Send', false).click();
    await tab('drinker', 'Juice'); await check('11-halted');
    await tab('drinker', 'Email'); await on('drinker').locator('.inbox button').first().click(); await check('12-drinker-shop'); await btn('drinker', 'I bought them').click();
    await tab('maker', 'Juice desk'); await check('13-bought'); await btn('maker', 'Restocked').click(); await check('14-making');
    await tab('drinker', 'Juice'); await check('15-drinker-making'); await tab('maker', 'Juice desk'); await btn('maker', 'Delivered').click();

    // 3. sign for it with a drawn signature
    await tab('drinker', 'Juice'); const pad = on('drinker').locator('.pad'); await pad.scrollIntoViewIfNeeded(); const b = await pad.boundingBox();
    await p.mouse.move(b.x + 40, b.y + 60); await p.mouse.down(); for (let i = 0; i < 24; i++) await p.mouse.move(b.x + 40 + i * 9, b.y + 55 + Math.sin(i) * 25); await p.mouse.up();
    await check('16-sign'); await btn('drinker', 'Sign for it').click(); await check('17-after');
    if (!(await on('drinker').locator('.money').textContent()).startsWith('$91')) errs.push(`${name}: ledger is not $91`);

    await expect(on('drinker').locator('.signed', { hasText: 'Signed' }), 'the labelled signature'); await on('drinker').locator('.rows').scrollIntoViewIfNeeded(); await check('17-signed');

    // 4. menu, wishlist, spice, fridge, logging, veto, skip controls
    await btn('drinker', 'Wish for', false).first().click();
    await on('drinker').locator('#wish').fill('cayenne'); await btn('drinker', 'Add').click(); await expect(p.getByText('Denied.'), 'the spice refusal');
    await on('drinker').locator('.wishes').scrollIntoViewIfNeeded(); await check('18-wishes');
    await on('drinker').locator('.ledger').scrollIntoViewIfNeeded(); await check('19-ledger');
    await p.getByRole('button', { name: 'Skip', exact: true }).click(); await p.getByRole('button', { name: 'Fill the glass for me' }).click();
    await tab('maker', 'Juice desk'); await btn('maker', 'Use this month’s veto').click(); await expect(p.getByText('No orders right now'), 'the veto');
    await on('maker').locator('.log button').first().click(); await on('maker').locator('.fridge').scrollIntoViewIfNeeded(); await check('20-fridge');
    await on('maker').locator('.ledger').scrollIntoViewIfNeeded(); await check('21-maker-ledger');
    // the stuck cases: an old order asks what happened, and the button starts clean either way
    const sheet = (t) => p.getByRole('button', { name: t }).click();
    await sheet('Fill the glass for me'); await sheet('Go to tomorrow'); await check('22-controls'); await tab('drinker', 'Juice'); await expect(p.getByText('Did you get your'), 'the question about yesterday'); await check('23-old');
    await tab('drinker', 'Button'); await btn('drinker', 'Press the juice button').click(); await tab('drinker', 'Juice'); await expect(p.getByText('What are you drinking?'), 'a clean start');
    await tab('maker', 'Email'); await on('maker').locator('.inbox button').first().click(); await check('24-did-you'); await btn('maker', 'I did make it').click(); await expect(p.getByText('Counted.'), 'the late count');
    await tab('drinker', 'Juice'); await btn('drinker', 'Start the press').click(); await p.waitForSelector('canvas'); await sheet('Go to tomorrow'); await expect(p.getByText('went flat'), 'the flat glass note'); await check('25-flat');
    // the ribbon: quiet at first, then follows one juice from order to signature, on both phones
    const skip = p.getByRole('button', { name: 'Skip', exact: true });
    await p.getByRole('button', { name: 'Start over' }).click(); if (await p.locator('.ribbon > div').count()) errs.push(`${name}: a ribbon with nothing going on`);
    await sheet('Fill the glass for me'); await skip.click();
    const rib = (w) => on(w).locator('.ribbon'), into = async (w, sel) => { await p.waitForTimeout(1200); const ok = await on(w).locator(sel).first().evaluate((e) => { const v = e.closest('.view').getBoundingClientRect(), r = e.getBoundingClientRect(); return r.top >= v.top - 2 && r.top < v.bottom - 60; }); if (!ok) errs.push(`${name}: the ribbon did not lead to ${sel}`); };
    await tab('maker', 'Email'); await expect(rib('maker').getByText('wants juice'), 'the order ribbon'); await check('26-ribbon-maker');
    await rib('maker').getByRole('button', { name: 'Answer' }).click(); await into('maker', '.now'); if (await rib('maker').locator('button').count()) errs.push(`${name}: the ribbon stayed after a tap`);
    await btn('maker', 'Juice in progress').click(); await tab('drinker', 'Button'); await expect(rib('drinker').getByText('is making your'), 'the making ribbon'); await check('27-ribbon-making');
    await rib('drinker').getByRole('button', { name: 'Dismiss' }).click(); if (await rib('drinker').locator('button').count()) errs.push(`${name}: the ribbon would not go away`);
    await see('maker'); await btn('maker', 'Delivered').click(); await see('drinker'); await expect(rib('drinker').getByText('is here'), 'the arrival ribbon'); await check('28-ribbon-here');
    await rib('drinker').getByRole('button', { name: 'Sign for it' }).click(); await into('drinker', '.slip'); await p.screenshot({ path: path.join(shots, `${name}-29-slip.png`) });
    await skip.click(); await p.getByRole('button', { name: 'Start over' }).click(); await expect(p.locator('.plunger'), 'the start');
  } catch (e) { errs.push(`${name}: ${String(e).split('\n').slice(0, 4).join(' ')}`); await p.screenshot({ path: path.join(shots, `${name}-FAIL.png`) }); }
  await ctx.close();
}
await browser.close(); server.close();
console.log(errs.length ? [...new Set(errs)].join('\n') : 'play: ok'); process.exit(errs.length ? 1 : 0);
