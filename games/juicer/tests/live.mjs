// Plays the relay version against a running copy of the relay: node tests/live.mjs <drinker link> <maker link>
// (the links that tools/preview-server.js in the bat-signals repo prints). Needs a fresh relay.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const [drinkerUrl, makerUrl] = process.argv.slice(2), base = new URL(drinkerUrl).origin;
fs.mkdirSync('tests/shots', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] }), errs = [];
const open = async (url, size) => { const p = await (await browser.newContext({ viewport: size })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(String(e))); await p.goto(url); await p.waitForSelector('.live .screen'); return p; };
const relay = async () => (await (await fetch(base + '/__state')).json()).juice.state, mails = async () => (await (await fetch(base + '/__emails')).json()).map((m) => m.subject);
const until = async (what, f) => { for (let i = 0; i < 60; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 150)); } throw new Error('never happened: ' + what); };
const fresh = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // what coming back to the page does
const look = async (p, id) => {
  await p.waitForTimeout(900); await p.screenshot({ path: `tests/shots/live-${id}.png` }); await p.addScriptTag({ content: axe });
  const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })); r.violations.forEach((v) => errs.push(`${id}: axe ${v.id} ${v.nodes[0].html.slice(0, 120)}`));
  if (await p.evaluate(() => { const v = document.querySelector('.view'); return v.scrollWidth > v.clientWidth + 1; })) errs.push(`${id}: scrolls sideways`);
  assert.ok(!/undefined|The drinker|The juicer/.test(await p.locator('body').innerText()), `${id}: a wrong name or a hole in the text`);
};
const tap = (p, name) => p.getByRole('button', { name, exact: true }).click();
const slice = (p, n) => p.evaluate((n) => { const g = document.querySelector('canvas').press; g.odds = 0; for (let i = 0; i < n; i++) g.slice(g.add(g.crate[i % g.crate.length], 2, 180, 400), 0); }, n);
try {
  const d = await open(drinkerUrl, { width: 390, height: 844 }), m = await open(makerUrl, { width: 1280, height: 860 });
  assert.equal(await d.locator('nav').count(), 0, 'the drinker has one page'); await look(d, '1-drinker'); await d.locator('.ledger').scrollIntoViewIfNeeded(); await look(d, '1-empty-ledger'); await look(m, '1-desk');

  // nothing to play until the box is pressed; then the page opens by itself
  assert.equal(await d.getByRole('button', { name: /^(Start the press|Play for)/ }).count(), 0); await d.getByRole('heading', { name: 'Press the button on the box' }).waitFor();
  const refused = await d.evaluate(() => fetch('/api', { method: 'POST', body: JSON.stringify({ token: window.BAT_TOKEN, action: 'act', args: { type: 'order', data: { name: 'Cheat', items: { beet: 5 } } } }) }).then((r) => r.json())); assert.equal(refused.result?.state.order ?? null, null, 'the relay took an order without a press');
  const press = async () => { await m.getByRole('button', { name: /^Press the button for/ }).click(); await until('the press', async () => (await relay()).light === 'pressed'); };
  await press(); await look(m, '1-pressed'); await d.getByRole('button', { name: 'Start the press' }).waitFor({ timeout: 7000 });

  // a glass, half filled, survives a reload; the full one is an order with an email
  await tap(d, 'Start the press'); await d.waitForSelector('canvas'); await slice(d, 3); await until('three pours saved', async () => (await relay()).play?.poured.length === 3);
  await d.reload(); await d.waitForSelector('canvas'); await look(d, '2-game'); assert.equal(await d.evaluate(() => document.querySelector('canvas').press.poured.length), 3);
  await slice(d, 2); await until('the order', async () => (await relay()).order?.status === 'waiting'); const name = (await relay()).order.name; assert.ok((await mails()).includes('Juice request: ' + name)); await look(d, '3-ordered');
  await fresh(m); await m.getByText('wants juice').first().waitFor(); await look(m, '3-desk');

  // missing, bought, restocked, delivered, signed, each side seeing the other's move
  await tap(m, 'Missing ingredients'); await m.locator('.outlist input').first().check(); await m.getByRole('button', { name: /^Send/ }).click(); await until('missing', async () => (await relay()).order.status === 'missing');
  await fresh(d); await d.getByText('Production halted').waitFor(); await look(d, '4-halted'); await tap(d, 'I bought them'); await until('bought', async () => (await relay()).order.status === 'bought');
  await fresh(m); await tap(m, 'Restocked'); await tap(m, 'Delivered'); await until('delivered', async () => (await relay()).ledger.length === 1);
  await fresh(d); await d.locator('.ribbon').getByRole('button', { name: 'Sign for it' }).click(); await look(d, '5-sign'); await d.getByRole('button', { name: 'Just stamp it' }).click(); await until('signed', async () => (await relay()).ledger[0].signed);
  await fresh(m); await m.getByText('signed for').first().waitFor(); await m.locator('nav button', { hasText: 'Email' }).click(); await look(m, '6-inbox'); await m.locator('nav button', { hasText: 'desk' }).click();

  // no signal: the tap waits and goes through once
  let down = 2; await m.route('**/api', (r) => (down-- > 0 ? r.abort() : r.continue())); await m.locator('.log .ideas button').first().click(); await m.getByText('Can’t reach JuiceTracker').waitFor(); await look(m, '7-offline');
  await until('the late juice', async () => (await relay()).ledger.length === 2); await m.waitForTimeout(3500); assert.equal((await relay()).ledger.length, 2); assert.equal(await m.locator('.trouble').count(), 0); await m.unroute('**/api');
  // the tap lands but the answer is lost: it still counts once
  let lost = 1; await m.route('**/api', async (r) => { if (lost-- > 0) { await r.fetch(); return r.abort(); } return r.continue(); }); await m.locator('.log .ideas button').nth(1).click(); await m.waitForTimeout(5000); assert.equal((await relay()).ledger.length, 3, 'a lost answer counted twice'); await m.unroute('**/api');

  // lost to the press
  await press(); await fresh(d); await tap(d, 'Start the press'); await d.waitForSelector('canvas'); await d.evaluate(() => { const g = document.querySelector('canvas').press; g.add('!sock', 1, 100, 540); g.begun = true; g.press = 497; });
  await d.getByRole('heading', { name: 'Womp womp' }).waitFor(); await until('the sock', async () => (await relay()).order?.name === 'Sock Juice'); const o = (await relay()).order; assert.ok(o.crushed && o.extras['!sock'] === 1 && !('!sock' in o.items)); await look(d, '8-crushed');
  // the next day, on both pages
  await fetch(base + '/__clock?days=1'); await fresh(d); await d.getByText('Did you get your Sock Juice?').first().waitFor(); await tap(d, 'No, start a new one'); await until('closed', async () => !(await relay()).order); await fresh(m); await m.locator('.ribbon').getByRole('button', { name: 'Answer' }).click(); await tap(m, 'I did make it'); await until('counted', async () => (await relay()).ledger.length === 4);
  // the relay refuses what a page may not do, and a dead link says so
  await d.evaluate(() => { window.BAT_TOKEN = 'gone'; }); await fresh(d); await d.getByText('link has expired').waitFor();
} catch (e) { errs.push(String(e.stack).split('\n').slice(0, 6).join('\n')); }
await browser.close(); console.log(errs.length ? errs.join('\n') : 'live: ok'); process.exit(errs.length ? 1 : 0);
