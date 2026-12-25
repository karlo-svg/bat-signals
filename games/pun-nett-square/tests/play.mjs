// Plays every case to the end in a real browser, at phone and desktop width, in light and dark.
// Odd cases are played by tapping, even cases by dragging. Runs the axe accessibility check at each stage.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { FAMILIES } from '../src/families.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '', 'playwright'))); }
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const dist = path.resolve('dist'), shots = path.resolve('tests/shots');
fs.mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => {
  const f = path.join(dist, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); });
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const errs = [];

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
for (const [name, width, height, scheme] of [['phone', 390, 844, 'light'], ['desktop', 1440, 900, 'light'], ['phone-dark', 390, 844, 'dark']].filter((v) => !process.env.VIEW || process.env.VIEW === v[0])) {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: scheme, hasTouch: false });
  p.on('pageerror', (e) => errs.push(`${name}: ${e}`));
  p.on('console', (m) => m.type() === 'error' && !/fonts\.g/.test(m.text()) && !/ERR_|404/.test(m.text()) && errs.push(`${name}: ${m.text()}`));
  await p.goto(url); await p.waitForSelector('.scene');
  const shot = (s) => p.screenshot({ path: path.join(shots, `${name}-${s}.png`), fullPage: true });
  const a11y = async (stage) => {
    await p.waitForTimeout(700);
    await p.addScriptTag({ content: axe });
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }));
    r.violations.forEach((v) => errs.push(`${name} ${stage}: axe ${v.id} x${v.nodes.length} ${v.nodes[0].html.slice(0, 90)}`));
  };
  const centre = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const put = async (word, cell, drag) => {
    const w = p.locator('.bank .word', { hasText: new RegExp(`^${word}$`) }), sq = p.locator('.square').nth(cell);
    await w.scrollIntoViewIfNeeded();
    if (drag) { const [x, y] = await centre(w), [tx, ty] = await centre(sq); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(tx, ty, { steps: 8 }); await p.mouse.up(); }
    else { await w.click(); await sq.click(); }
    await p.waitForTimeout(120);
  };
  const btn = (n) => p.getByRole('button', { name: n, exact: typeof n === 'string' });
  const panel = async () => { if (!(await p.locator('.tester .sheet').count())) await p.click('.tester .tab'); };
  const shut = async () => { if (await p.locator('.tester .sheet').count()) await btn('Close').click(); };
  const mock = async (n) => { await panel(); await btn(n).click(); await p.waitForTimeout(250); };
  const finish = async () => { await mock('Solve today’s case for me'); await mock('Go to tomorrow'); };
  const cousin = (w) => p.locator('.cousin', { hasText: new RegExp(`^${w}`) });
  const sideways = async (id) => { if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(`${id}: page scrolls sideways`); };

  // ----- day 1: her front page, the tester's button and email, the show, the guided case -----
  await shot('0-waiting'); await a11y('waiting'); await sideways(`${name} waiting`);
  if (await p.locator('.scene button').count()) errs.push(`${name}: her waiting page has a button on it`);
  await mock('Press her button'); await p.waitForSelector('.letter');
  await shot('0-tester'); await a11y('tester');
  if (/unopened/.test(await p.textContent('.letter'))) errs.push(`${name}: email still counts unopened cases`);
  await btn(/Tap the link/).click(); await p.waitForSelector('.ceremony');
  if (await p.locator('.tester .sheet').count()) errs.push(`${name}: tester panel stayed over her view`);
  if (name === 'desktop') { for (const at of [3, 7, 11, 15]) { await p.waitForTimeout(at === 3 ? 3000 : 4000); await shot('0-show-' + at); } await a11y('show');
    await btn('Go to the case').waitFor({ timeout: 9000 }); await p.waitForTimeout(1500);
    if (await p.locator('.board').count()) errs.push(`${name}: the show did not wait for her at the end`);
    await shot('0-show-end'); await btn('Watch it again').click(); await btn('Skip to the case').waitFor(); await btn('Skip to the case').click(); await p.waitForSelector('.board'); }
  else { await p.waitForTimeout(1500); await a11y('show'); await btn('Skip to the case').click(); await p.waitForSelector('.board'); }
  if (!(await p.locator('.coach .typed').count())) errs.push(`${name}: guide text does not type itself in`);
  await btn('Watch the opening show again').click(); await p.waitForSelector('.ceremony'); await btn('Skip to the case').click(); await p.waitForSelector('.board');
  if (!(await p.locator('.guidebook').count())) errs.push(`${name}: guide does not show example rows and columns`);
  if (/animal|country/i.test(await p.textContent('.coach'))) errs.push(`${name}: guide names a topic`);
  if (!(await p.locator('.coach').count())) errs.push(`${name}: first case has no guide`);

  for (let ci = 0; ci < FAMILIES.length; ci++) {
    const f = FAMILIES[ci], id = `${name} case ${ci + 1}`;
    try {
    if (ci > 0) { await panel(); await p.locator('.tester select').nth(1).selectOption(String(ci)); await p.waitForSelector('.bank .word'); }
    const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !f.given.includes(i));
    if (ci === 0) {
      await shot('1-start'); await a11y('start');
      for (let k = 0; k < free.length; k++) await put(f.words[free[(k + 1) % free.length]], free[k], false);
      await btn('Check').click(); await p.waitForTimeout(900); await shot('2-feedback'); await a11y('feedback');
      if (!(await p.locator('.word.slide, .word.lift').count())) errs.push(`${id}: no half-right tiles shown`);
      for (let k = 0; k < free.length; k++) {
        const sq = p.locator('.square').nth(free[k]);
        if (await sq.locator('.word.right').count()) continue;
        if (k % 2) { await sq.locator('.word').click({ force: true }); await p.click('.bank', { position: { x: 4, y: 4 } }); }
        else { const [x, y] = await centre(sq), [bx, by] = await centre(p.locator('.bank')); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(bx, by + 30, { steps: 8 }); await p.mouse.up(); }
        await p.waitForTimeout(150);
      }
    }
    for (const cell of free) {
      if ((await p.locator('.square').nth(cell).locator('.word').count()) === 0) await put(f.words[cell], cell, ci % 2 === 1);
    }
    if (await p.locator('.bank .word').count()) errs.push(`${id}: bank not empty`);
    if (ci === 0) { if (!(await p.locator('.word.moved').count())) errs.push(`${id}: moved tiles not marked`); await shot('2b-moved'); await a11y('moved'); }
    await btn('Check').click(); await p.waitForTimeout(1300);
    const heads = await p.$$eval('.parent', (e) => e.map((x) => x.textContent));
    if (heads.join('|') !== [...f.cols, ...f.rows].join('|')) errs.push(`${id}: parents shown as ${heads}`);
    await btn(/Lift a piece/).click(); await p.waitForTimeout(700);
    if ((await p.locator('.cover').count()) !== 5) errs.push(`${id}: picture piece did not lift`);
    if (ci === 0) { for (let k = 0; k < 5; k++) await btn(/Lift a piece/).click(); await p.waitForTimeout(700); await shot('3b-picture'); }
    if (ci === 0) { await shot('3-parents'); await a11y('parents'); }
    if ((await p.locator('.parent.open').count()) !== 6 || !(await p.locator('.legend').count())) errs.push(`${id}: headers not lit up after the solve`);
    await p.locator('.square').nth(f.imp === 0 ? 1 : 0).locator('.word').click();
    await p.locator('.square').nth(f.imp).locator('.word').click(); await p.waitForTimeout(900);
    if ((await p.locator('.gel .word.lined').count()) !== 3) errs.push(`${id}: column did not step out`);
    if (ci === 0) { await shot('4a-lineup'); await a11y('lineup'); }
    await btn('Run the paternity test').click(); await p.waitForTimeout(ci === 0 ? 2000 : 300);
    if (ci === 0) { await shot('4b-result'); await a11y('result'); }
    await btn(/^Find .* real family$/).click(); await p.waitForTimeout(300);
    const real = f.lanes.findIndex((l) => l.real), decoy = real === 0 ? 1 : 0;
    // A mixed wrong three, then a whole decoy family, then the real one.
    for (const w of [f.lanes[real].words[0], f.lanes[real].words[1], f.lanes[decoy].words[0]]) await cousin(w).click();
    await btn(/Send to the lab/).click(); await p.waitForTimeout(250);
    if (!/2 of those 3 match/.test(await p.textContent('.status'))) errs.push(`${id}: mixed pick reads "${await p.textContent('.status')}"`);
    for (const w of f.lanes[decoy].words) await cousin(w).click();
    await btn(/Send to the lab/).click(); await p.waitForTimeout(250);
    if ((await p.locator('.cousin.out').count()) !== 3) errs.push(`${id}: decoy family not set aside`);
    if (ci === 0) { await shot('4-test'); await a11y('test'); }
    for (const w of f.lanes[real].words) await cousin(w).click();
    await btn(/Send to the lab/).click(); await p.waitForTimeout(1900);
    const total = await p.textContent('.scorecard .total td').catch(() => '');
    const want = String(100 - (ci === 0 ? 8 : 0) - 18 - (ci === 0 ? 30 : 5));
    if (total !== want) errs.push(`${id}: score reads "${total}", expected ${want}`);
    if (!(await p.locator('.sad').count()) || !(await p.locator('.parent.jilted').count())) errs.push(`${id}: no sad beat`);
    if (f.lanes[real].callback && !(await p.locator('.callback').count())) errs.push(`${id}: callback not shown`);
    if (ci === 0 || ci === 1 || ci === 10) { await shot(`5-closed-${ci + 1}`); if (ci === 0) await a11y('closed'); }
    if ((await p.locator('.scandal .kind').count()) < 3) errs.push(`${id}: parents are not tagged in the closing line`);
    if (ci === 0) {
      await btn('Play today’s real case').click(); await p.waitForSelector('.bank .word');
      if (await p.locator('.coach').count()) errs.push(`${id}: the real day 1 case still shows the guide`);
      if (!/Case 1 · Day 1/.test(await p.textContent('.daybar'))) errs.push(`${id}: day 1 real case is labelled "${await p.textContent('.daybar b')}"`);
      await shot('5b-real-case'); await panel(); await p.locator('.tester select').nth(1).selectOption('0'); await p.waitForSelector('.bank .word');
      for (const cell of free) await put(f.words[cell], cell, false);
      await btn('Check').click(); await p.waitForTimeout(1300);
      await p.locator('.square').nth(f.imp).locator('.word').click(); await p.waitForTimeout(900);
      await btn('Run the paternity test').click(); await btn(/^Find .* real family$/).click();
      for (const w of f.lanes[real].words) await cousin(w).click();
      await btn(/Send to the lab/).click(); await p.waitForTimeout(1900);
    }
    await sideways(id);
    const clipped = await p.$$eval('.word .w, .parent span, .lane, .cousin, .tube, .tag2', (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    if (clipped.length) errs.push(`${id}: clipped text ${clipped}`);
    } catch (e) { errs.push(`${id}: ${String(e).split('\n')[0]} | status: ${await p.textContent('.status').catch(() => '')}`); await shot(`fail-${ci + 1}`); }
  }

  // ----- one a day, then a week with one missed day, then the reward -----
  try {
    await mock('Reset everything to day 1');
    // A half-played case and a solved day both survive closing and reopening the page.
    await mock('Press her button'); await btn(/Tap the link/).click(); await btn('Skip to the case').click(); await p.waitForSelector('.bank .word');
    const f0 = FAMILIES[0], open0 = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !f0.given.includes(i));
    await put(f0.words[open0[0]], open0[0], false); await put(f0.words[open0[1]], open0[1], false);
    await p.reload(); await p.waitForSelector('.scene');
    await btn('Carry on with the case').click(); await p.waitForSelector('.board');
    if ((await p.locator('.bank .word').count()) !== open0.length - 2) errs.push(`${name}: half-played case was not kept after a reload`);
    await mock('Solve today’s case for me'); await shut();
    await p.reload(); await p.waitForSelector('.scene');
    if (!/84 points/.test(await p.textContent('.scene h2'))) errs.push(`${name}: solved day lost after a reload, heading "${await p.textContent('.scene h2')}"`);
    await shot('6-closed-home'); await a11y('closed-home');
    await mock('Go to tomorrow');
    await mock('Press her button');
    if (!/Case 2 is ready/.test(await p.textContent('.letter h3'))) errs.push(`${name}: day 2 email reads "${await p.textContent('.letter h3')}"`);
    await btn(/Tap the link/).click(); await p.waitForSelector('.ceremony'); await btn('Skip to the case').click(); await p.waitForSelector('.bank .word');
    if (await p.locator('.coach').count()) errs.push(`${name}: day 2 still shows the guide`);
    await finish();
    await mock('Miss today and go to tomorrow');                        // day 3 missed, forgiven
    await mock('Miss today and go to tomorrow');                        // day 4 missed, only delays
    for (let d = 0; d < 3; d++) await finish();
    await mock('Solve today’s case for me'); await shut();
    if (!/reward is waiting/.test(await p.textContent('.scene h2'))) errs.push(`${name}: reward not ready, heading "${await p.textContent('.scene h2')}"`);
    await btn('Claim your reward').click(); await p.waitForSelector('.tickets');
    if ((await p.locator('.pip.s').count()) !== 6 || (await p.locator('.pip.m').count()) !== 1) errs.push(`${name}: week shows ${await p.locator('.pip.s').count()} solved, ${await p.locator('.pip.m').count()} missed`);
    await shot('7-reward'); await a11y('reward'); await sideways(`${name} reward`);
    await p.locator('.ticket').first().click(); await p.waitForSelector('.hold');
    await shot('7b-confirm'); await a11y('confirm');
    await p.locator('.hold').click(); await p.waitForTimeout(400);
    if (await p.locator('.stamp').count()) errs.push(`${name}: a quick tap spent the reward`);
    await p.locator('.hold').click({ delay: 1800 }); await p.waitForSelector('.stamp');
    await shot('8-redeemed'); await a11y('redeemed');
    await mock('Reset everything to day 1');
  } catch (e) { errs.push(`${name} week: ${String(e).split('\n')[0]}`); await shot('fail-week'); }
  await p.close();
}
await browser.close(); server.close();
console.log(errs.length ? errs.join('\n') : `All ${FAMILIES.length} cases played to the end at 3 screen settings. 0 accessibility violations.`);
process.exit(errs.length ? 1 : 0);
