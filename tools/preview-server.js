// Local preview of the relay: runs relay/Code.gs in Node with fake Apps Script
// services, so the portals and the board protocol can be tried without Google.
//
//   node tools/preview-server.js            → http://localhost:8787
//
// Emails are printed to the console instead of sent. State lives in memory.
// Test helpers: GET /__emails (every email so far), GET /__clock?days=1 (move the calendar on).
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RELAY = path.join(__dirname, '..', 'relay');
const PORT = +process.env.PORT || 8787;
const BASE = `http://localhost:${PORT}/exec`;

const props = {}, cache = {}, sent = [];
let scriptId = 'preview-live';
const out = (content, mime) => ({ content, mime,
  setMimeType(m) { this.mime = m; return this; }, setTitle() { return this; }, addMetaTag() { return this; },
  setFaviconUrl() { return this; }, getContent() { return this.content; }, setContent(c) { this.content = c; return this; } });

// Stand-in for google.script.run, so pages built for Apps Script work here (calls go to POST /api).
const RUN_SHIM = `<script>if(!window.google)window.google={script:{get run(){let ok=()=>{},no=()=>{};const r={withSuccessHandler(f){ok=f;return r},withFailureHandler(f){no=f;return r},api(token,action,args){fetch('/api',{method:'POST',body:JSON.stringify({token,action,args})}).then(x=>x.json()).then(j=>j.error?no(new Error(j.error)):ok(j.result),no)}};return r}}};</script>`;

// Minimal HtmlService templating: <?= x ?> (escaped; JSON in <script>), <?!= x ?> (raw).
function template(file) {
  const src = fs.readFileSync(path.join(RELAY, file + '.html'), 'utf8');
  const t = { evaluate() {
    const scope = Object.assign({}, this, { include: ctx.include });
    const html = src.replace(/<\?(!?)=\s*([\s\S]*?)\s*\?>/g, (_, raw, expr) => {
      const v = vm.runInNewContext(expr, scope);
      return raw ? String(v) : JSON.stringify(v);   // our only <?= ?> uses are inside <script>
    });
    return out(html.replace('<head>', '<head>' + RUN_SHIM), 'text/html');
  } };
  return t;
}

const ctx = vm.createContext({
  console, JSON, Math, Date, Object, String, Number, Array, Set, Error, Intl,
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); },
    setProperties: o => { for (const k in o) props[k] = String(o[k]); }, deleteProperty: k => { delete props[k]; },
    deleteAllProperties: () => { for (const k in props) delete props[k]; },
    getProperties: () => ({ ...props }) }) },
  Utilities: { formatDate: (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  CacheService: { getScriptCache: () => ({
    get: k => (cache[k] && cache[k].exp > Date.now() ? cache[k].v : null),
    put: (k, v, s) => { cache[k] = { v: String(v), exp: Date.now() + (s || 600) * 1000 }; },
    remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => { delete cache[k]; }) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  MailApp: { getRemainingDailyQuota: () => 100 - sent.length,
    sendEmail: m => { sent.push(m); console.log(`\n📧 ${m.subject}\n   ${m.body.split('\n')[0]}`); } },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'you@example.com' }) },
  ScriptApp: { getService: () => ({ getUrl: () => BASE }), getScriptId: () => scriptId },
  ContentService: { createTextOutput: s => out(s, 'text/plain'), MimeType: { TEXT: 'text/plain', JSON: 'application/json' } },
  HtmlService: { createTemplateFromFile: template,
    createHtmlOutputFromFile: f => out(fs.readFileSync(path.join(RELAY, f + '.html'), 'utf8'), 'text/html'),   // throws if missing, like Apps Script
    createHtmlOutput: h => out(h, 'text/html') },
  Logger: { log: s => console.log(s) },
});
// Apps Script loads every .gs file into one global scope; the rules bundles first.
for (const f of fs.readdirSync(RELAY).filter((f) => f.endsWith('.gs')).sort((a, b) => (a.startsWith('Rules') ? -1 : 0) - (b.startsWith('Rules') ? -1 : 0))) {
  vm.runInContext(fs.readFileSync(path.join(RELAY, f), 'utf8'), ctx, { filename: f });
}
props.PREVIEW = '1';   // lets the preview move its clock like the test copy
ctx.setup();
if (process.env.TEST_COPY) {   // TEST_COPY=1 node tools/preview-server.js: behave like a copy made with makeTestCopy
  try { ctx.makeTestCopy(); throw new Error('makeTestCopy ran in the live project'); } catch (e) { if (!/LIVE project/.test(e.message)) throw e; }
  scriptId = 'preview-copy'; ctx.makeTestCopy();
}
ctx.__sent = sent;

http.createServer((req, res) => {
  vm.runInContext('PROPS_ = null', ctx);   // each Apps Script request starts with fresh globals
  const u = new URL(req.url, BASE);
  if (u.pathname === '/api' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      const { token, action, args } = JSON.parse(body || '{}');
      let r;
      try { r = { result: ctx.api(token, action, args) }; } catch (e) { r = { error: e.message }; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(r));
    });
    return;
  }
  if (u.pathname === '/exec' && req.method === 'POST') {   // pages hosted outside Google (site/index.html)
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      const o = ctx.doPost({ postData: { contents: body } });
      res.writeHead(200, { 'Content-Type': o.mime, 'Access-Control-Allow-Origin': '*' });
      res.end(o.content);
    });
    return;
  }
  if (u.pathname.startsWith('/site/')) {   // what GitHub Pages serves
    const f = u.pathname === '/site/' ? 'site/index.html' : /^\/site\/Page_(juice|puzzle)\.html$/.test(u.pathname) ? 'relay' + u.pathname.slice(5) : null;
    if (!f) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(require('fs').readFileSync(require('path').join(__dirname, '..', f)));
  }
  if (u.pathname === '/exec') {
    const o = ctx.doGet({ parameter: Object.fromEntries(u.searchParams) });
    res.writeHead(200, { 'Content-Type': o.mime + '; charset=utf-8' });
    return res.end(o.content);
  }
  if (u.pathname === '/__clock') {
    const shift = Number(props.CLOCK_SHIFT_MS || 0) + Number(u.searchParams.get('days') || 0) * 86400000;
    props.CLOCK_SHIFT_MS = String(shift); cache.LED_juice = cache.LED_puzzle = undefined;
    res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('shift days ' + shift / 86400000);
  }
  if (u.pathname === '/__state') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ juice: ctx.loadRec_('juice'), puzzle: ctx.loadRec_('puzzle') })); }
  if (u.pathname === '/__emails') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(sent)); }
  res.writeHead(302, { Location: ctx.links_().admin }); res.end();
}).listen(PORT, () => console.log(`\nPreview running: ${ctx.links_().admin}`));
