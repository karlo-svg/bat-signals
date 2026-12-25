// Progress must survive a reload even when the browser forgets everything: a stand-in for the hosting page's saved data.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const dist = path.resolve('dist');
const server = http.createServer((q, r) => fs.readFile(path.join(dist, q.url === '/' ? 'index.html' : q.url), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': /js$/.test(q.url) ? 'text/javascript' : /css$/.test(q.url) ? 'text/css' : 'text/html' }); r.end(e ? '' : d); })).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
let saved = null;
const visit = async () => {
  const ctx = await browser.newContext(), p = await ctx.newPage(); // a new context has empty browser storage
  await p.exposeFunction('dbGet', () => saved); await p.exposeFunction('dbSet', (v) => { saved = v; });
  await p.addInitScript(() => { window.claude = { use: async () => ({ doc: () => ({ get: async () => { const v = await window.dbGet(); return { exists: !!v, data: () => v }; }, set: (v) => window.dbSet(v) }) }) }; });
  await p.goto(`http://localhost:${server.address().port}/`); await p.waitForSelector('.plunger'); await p.waitForTimeout(500); return p;
};
let p = await visit(); await p.click('.plunger', { force: true }); await p.waitForTimeout(900);
assert.ok(saved, 'the press was saved');
p = await visit(); assert.match(await p.locator('.guide').textContent(), /plays for a juice/, 'a fresh browser picks up where he left off');
await browser.close(); server.close(); console.log('save: ok');
