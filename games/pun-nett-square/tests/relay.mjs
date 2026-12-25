// Plays day 1 of the real-gift page (../../relay/Page_puzzle.html) against a stand-in for the relay.
// The stand-in applies actions with the same rule file the relay bundles (src/loop.js), as relay/Code.gs does.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { FAMILIES } from '../src/families.js';
import * as Rules from '../src/loop.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '', 'playwright'))); }
fs.mkdirSync('tests/shots', { recursive: true });
const errs = [], seen = [];
let state = Rules.fresh();
const boot = () => ({ gift: 'puzzle', role: 'recipient', state, start: '2026-12-25', today: '2026-12-25', tz: 'America/Los_Angeles', people: { maker: 'Maker', drinker: 'Drinker', player: 'Testplayer' } });
function api(token, action, args) {
  if (token !== 'tok') throw new Error('bad token');
  if (action === 'state') return boot();
  const s = state, d = args.data || {}; seen.push(args.type);
  if (args.type === 'mid') { if (s.pressed && !s.today) state = { ...s, mid: { day: s.day, g: d.g } }; }
  else if (args.type === 'warm') { if (s.pressed) state = Rules.warmedUp(s); }
  else if (args.type === 'solve') { if (!s.today) state = Rules.solveToday(s, { ...d.result, ci: s.next }); }
  else if (args.type === 'claim') { if (s.ready) state = { ...s, stage: 'reward' }; }
  else if (args.type === 'redeem') state = Rules.redeem(s, d.choice);
  else throw new Error('Not allowed: ' + args.type);
  return boot();
}
const page = () => fs.readFileSync(path.resolve('../../relay/Page_puzzle.html'), 'utf8').replace('<?= token ?>', '"tok"').replace('<?!= boot ?>', JSON.stringify(boot()));
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page()); }).listen(0);
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
p.on('pageerror', (e) => errs.push(String(e)));
await p.exposeFunction('__api', (t, a, g) => { try { return { ok: api(t, a, g) }; } catch (e) { return { err: String(e.message) }; } });
await p.addInitScript(() => {
  const make = (ok, no) => ({ withSuccessHandler: (f) => make(f, no), withFailureHandler: (f) => make(ok, f),
    api: (t, a, g) => window.__api(t, a, g).then((r) => (r.err ? no && no(new Error(r.err)) : ok && ok(r.ok))) });
  window.google = { script: { run: make() } };
});
const btn = (n) => p.getByRole('button', { name: n, exact: typeof n === 'string' });
const cousin = (w) => p.locator('.cousin', { hasText: new RegExp(`^${w}`) });
async function solve(ci) {
  const f = FAMILIES[ci];
  for (const cell of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    if (f.given.includes(cell) || (await p.locator('.square').nth(cell).locator('.word').count())) continue;
    await p.locator('.bank .word', { hasText: new RegExp(`^${f.words[cell]}$`) }).click(); await p.locator('.square').nth(cell).click(); await p.waitForTimeout(100);
  }
  await btn('Check').click(); await p.waitForTimeout(1300);
  await p.locator('.square').nth(f.imp).locator('.word').click(); await p.waitForTimeout(900);
  await btn('Run the paternity test').click(); await btn(/^Find .* real family$/).click();
  for (const w of f.lanes.find((l) => l.real).words) await cousin(w).click();
  await btn(/Send to the lab/).click(); await p.waitForTimeout(1900);
}
try {
  await p.goto(url); await p.waitForSelector('.scene');
  if (await p.locator('.tester').count()) errs.push('the tester panel is in the real page');
  if (!/Testplayer/.test(await p.textContent('.scene'))) errs.push('her name from the relay is not shown');
  if (await p.locator('.scene button').count()) errs.push('waiting page has a button');
  state = Rules.press(state);                                   // the real button
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await btn('Open today’s case').waitFor({ timeout: 5000 });
  await btn('Open today’s case').click(); await btn('Skip to the case').click(); await p.waitForSelector('.bank .word');
  const f0 = FAMILIES[0], open0 = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !f0.given.includes(i));
  await p.locator('.bank .word', { hasText: new RegExp(`^${f0.words[open0[0]]}$`) }).click(); await p.locator('.square').nth(open0[0]).click();
  await p.waitForTimeout(2500);
  if (!state.mid || state.mid.g.bank.length !== open0.length - 1) errs.push('half-played board did not reach the relay');
  await p.reload(); await btn('Carry on with the case').click(); await p.waitForSelector('.board');
  if ((await p.locator('.bank .word').count()) !== open0.length - 1) errs.push('half-played board not restored from the relay');
  await solve(0); await p.waitForTimeout(500);
  if (!state.warm || state.today || state.run.length) errs.push('warm-up was not recorded as a warm-up: ' + JSON.stringify({ warm: state.warm, today: !!state.today, run: state.run }));
  await btn('Play today’s real case').click(); await p.waitForSelector('.bank .word');
  await solve(1); await p.waitForTimeout(500);
  if (!state.today || state.today.ci !== 1 || state.run.join('') !== 'S' || state.points !== state.today.total) errs.push('day 1 real case not recorded: ' + JSON.stringify(state.today));
  await p.reload(); await p.waitForSelector('.scene');
  if (!new RegExp(state.today.total + ' points').test(await p.textContent('.scene h2'))) errs.push('solved day not shown after reload');
  if ((await p.locator('.scandal .kind').count()) < 3) errs.push('front page verdict lost its name tags');
  // Straight to a finished week, then claim and redeem by holding.
  state = { ...Rules.nextDay(state), run: ['S', 'S', 'S', 'S', 'S', 'S', 'S'], ready: true, points: 500 };
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await btn('Claim your reward').waitFor({ timeout: 5000 }); await btn('Claim your reward').click();
  await p.locator('.ticket').nth(1).click(); await p.locator('.hold').click({ delay: 1800 }); await p.waitForSelector('.stamp'); await p.waitForTimeout(500);
  if (state.rewards.length !== 1 || state.rewards[0].choice !== 'next game') errs.push('redeem did not reach the relay: ' + JSON.stringify(state.rewards));
  if (seen.some((t) => !['mid', 'warm', 'solve', 'claim', 'redeem'].includes(t))) errs.push('unexpected actions: ' + seen);
  await p.screenshot({ path: 'tests/shots/relay-redeemed.png' });
} catch (e) { errs.push(String(e).split('\n')[0]); await p.screenshot({ path: 'tests/shots/relay-fail.png', fullPage: true }); }
await browser.close(); server.close();
console.log(errs.length ? errs.join('\n') : `Real-gift page passes against the stand-in relay. Actions sent: ${[...new Set(seen)].join(', ')}.`);
process.exit(errs.length ? 1 : 0);
