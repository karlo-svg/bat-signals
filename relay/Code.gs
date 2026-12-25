/**
 * Bat Signals relay, v2: the one shared record behind each gift.
 *
 * Juice box  → JuiceTracker (the juicer game)       rules: RulesJuice.gs  (global JuiceRules)
 * Puzzle box → The Pun-nett Square (daily puzzle)   rules: RulesPuzzle.gs (global PuzzleRules)
 *
 * The rules files are generated from the pages' own source by tools/build-rules.mjs,
 * so the relay and the pages run the exact same rules. This file only adds what a
 * page can't do on its own: the button, the calendar (midnight), real emails,
 * one-tap answer links in those emails, and the light on each box.
 *
 * Links (all made by setup(); see showLinks()):
 *   ?d=<deviceKey>                 a box polls this (plain text: what its light shows)
 *   ?p=juice&t=<juice token>       juice recipient's page    ?p=puzzle&t=<puzzle token>   puzzle recipient's page
 *   ?p=admin&t=<admin token>       Karlo's control page (also opens either page as Karlo)
 *   ?p=juice&t=<admin>&do=start&no=7   one-tap answer from an email
 *
 * Nothing personal lives in this file: names, email addresses and keys are in
 * Script Properties, set from the control page.
 */

const GIFTS = ['juice', 'puzzle'];
const ALERT_COOLDOWN_S = 60;
const LED_CACHE_S = 45;   // any change clears it at once; this only paces the read quota
const CHUNK = 8000;                 // Script Properties hold at most 9 KB per value
const PRESS_AMBER_MS = 60 * 1000;   // puzzle light: amber for a minute after a press, then blue
const PRESS_BLUE_MS = 5 * 60 * 1000; // ...and off 5 min after the press: "if the blue fades to nothing in 5 minutes it did its job" (Karlo, 25 Dec)
const ANGRY_FX_MS = 2 * 60 * 1000;   // the "go look at your case" siren is offered this long after a repeat press
const READY_GREEN_MS = 5 * 60 * 1000;    // "your juice is ready" green: Karlo found 20 min too long (24 Dec)
const FX_WINDOW_MS = 10 * 60 * 1000;    // puzzle one-off shows (solved / reward) are offered this long, so a late poll still gets them

// Light looks: [pattern, r, g, b, periodMs]. Change colours here; boxes pick it up within ~20 s.
const LOOKS = {
  off:          ['off', 0, 0, 0, 3000],
  amber:        ['solid', 255, 110, 0, 3000],
  amberBreathe: ['breathe', 255, 110, 0, 2600],
  amberSparkle: ['sparkle', 255, 140, 20, 3000],
  blueBreathe:  ['breathe', 30, 60, 255, 3600],
  blue:         ['solid', 30, 60, 255, 3000],
  greenPulse:   ['pulse', 0, 255, 40, 1400],
  greenBreathe: ['breathe', 0, 255, 40, 4000],
  party:        ['rainbow', 0, 0, 0, 4000],
};

/** What the juice box shows (colours agreed with Karlo, 23 Dec). */
function juiceLook_(s, meta) {
  const o = s.order;
  if (o && o.status === 'waiting') return 'amber';           // order received, waiting on the juicer
  if (o && o.status === 'making') return 'amberBreathe';     // being made
  if (o && o.status === 'missing') return 'blueBreathe';     // waiting on groceries (the drinker's move)
  if (o && o.status === 'bought') return 'blue';             // groceries bought, waiting on the juicer
  if (!o && s.light === 'pressed') return 'amberSparkle';    // pressed: go play for a juice (wins over a recent green)
  if (meta.deliveredAt && now_() - meta.deliveredAt < READY_GREEN_MS) return 'greenPulse';  // juice is ready
  return 'off';
}

/** What the puzzle box shows (colours agreed with Karlo, 23 Dec; solved/reward made one-off shows 25 Dec:
 *  green all day "is gonna heat up and be a waste of energy"). After a solve or a reward the light rests off. */
function puzzleLook_(s, meta) {
  if (s.ready || s.today) return 'off';                       // the one-off show below did the celebrating
  if (s.pressed && meta.pressedAt) {
    const since = now_() - meta.pressedAt;
    return since < PRESS_AMBER_MS ? 'amber' : since < PRESS_BLUE_MS ? 'blueBreathe' : 'off';
  }
  return 'off';
}

/** A one-off show for the puzzle box, offered for FX_WINDOW_MS. The box (v10+) plays each id once, even
 *  across restarts. solved = green brightens, blinks, then fades out over ~30 s; reward = one quick rainbow;
 *  both = the day-7 solve; angry = pressed again while today's case sits unsolved (red/blue siren). Returns '' or 'fx <id> <name>'. */
function puzzleFx_(s, meta) {
  const now = now_(), fresh = t => t && now - t < FX_WINDOW_MS;
  const won = s.ready && fresh(meta.readyAt), solved = s.today && fresh(meta.solvedAt);
  if (won && solved) return 'fx ' + meta.solvedAt + ' both';
  if (won) return 'fx ' + meta.readyAt + ' reward';
  if (solved) return 'fx ' + meta.solvedAt + ' solved';
  if (s.pressed && !s.today && meta.angryAt && now - meta.angryAt < ANGRY_FX_MS) return 'fx ' + meta.angryAt + ' angry';
  return '';
}

// ------------------------------------------------------------------ setup

function setup() {
  if (!getKeys_().admin) {
    const k = { admin: rand_(24) };
    GIFTS.forEach(g => { k['portal_' + g] = rand_(16); k['device_' + g] = rand_(16); });
    setProps_({ KEYS: JSON.stringify(k) }); CacheService.getScriptCache().remove('KEYS');
  }
  if (!prop_('CONFIG')) setProps_({ CONFIG: JSON.stringify(defaultConfig_()) });
  if (!prop_('HOME_ID')) setProps_({ HOME_ID: ScriptApp.getScriptId() });   // lets makeTestCopy tell the live project from a copy
  GIFTS.forEach(g => { if (!loadRec_(g)) saveRec_(g, freshRec_(g)); });
  MailApp.getRemainingDailyQuota();   // asks for mail permission now, not on the first press
  showLinks();
}

/**
 * Run ONLY in a copy of the live project (File → Make a copy). Turns that copy into the test copy:
 * new links and board keys, blank emails, fresh gifts, a TEST banner on every page, [TEST] on every
 * email, and a "go to tomorrow" button. Nothing in it can reach the live project's data or emails.
 */
function makeTestCopy() {
  const home = prop_('HOME_ID');
  if (home && home === ScriptApp.getScriptId()) throw new Error('This is the LIVE project. Make a copy first (File → Make a copy), then run makeTestCopy in the copy.');
  if (!home && getKeys_().admin && !prop_('TEST_COPY')) throw new Error('This project was set up before test copies existed. Run setup once here, then copy it, then run makeTestCopy in the copy.');
  PropertiesService.getScriptProperties().deleteAllProperties();   // drops anything copied over from the live project
  CacheService.getScriptCache().removeAll(['KEYS', 'LED_juice', 'LED_puzzle', 'MAILFAIL']);
  PROPS_ = null;
  setProps_({ TEST_COPY: '1', HOME_ID: ScriptApp.getScriptId() });
  setup();
  Logger.log('🧪 This is now the TEST copy. Deploy it as its own web app, then run showLinks.');
}

function testing_() { return prop_('TEST_COPY') === '1' || prop_('PREVIEW') === '1'; }

function showLinks() {
  if (!linksOk_()) Logger.log('⚠️ These links end in /dev and only work for you. Paste the Web app URL from Deploy into the control page (Setup → Web app address), then run showLinks again.');
  if (prop_('TEST_COPY') === '1') Logger.log('🧪 TEST COPY: these links are for testing only, never for the real recipients.');
  const L = links_();
  Logger.log('Karlo, control page (bookmark it): ' + L.admin);
  GIFTS.forEach(g => {
    Logger.log(g + ' page for ' + who_(g) + ': ' + L[g].portal);
    Logger.log(g + ' board link (paste into BatSignal-Setup): ' + L[g].device);
  });
}

/** New page links for both recipients (if a link was forwarded around). Board links stay. */
function rotatePageLinks() {
  const k = getKeys_();
  GIFTS.forEach(g => { k['portal_' + g] = rand_(16); });
  setProps_({ KEYS: JSON.stringify(k) }); CacheService.getScriptCache().remove('KEYS');
  showLinks();
}

function defaultConfig_() {
  return {
    tz: 'America/Los_Angeles',
    names: { karlo: 'Karlo', juice: 'Juice VIP', puzzle: 'Puzzler' },   // shown on pages and emails; set the real ones on the control page
    emails: { karlo: '', juice: '', puzzle: '' },              // blank Karlo = this Google account; blank others = no email
    juice: {}, puzzle: {},
  };
}

function freshRec_(g) {
  const today = today_();
  let state;
  if (g === 'juice') {
    state = JuiceRules.fresh(today);
    state.ledger = []; state.nextNo = 1;          // the mockup's sample juices don't come with the real gift
  } else {
    state = PuzzleRules.fresh();
  }
  return { state, start: today, meta: { pids: [], mailed: [] } };
}

// ------------------------------------------------------------------ routing

function doGet(e) {
  const q = (e && e.parameter) || {};
  try {
    if (q.d) return device_(q);
    const role = roleFor_(q.t);
    if (!role) return note_('🦇 Nothing to see here.');
    if (q.do) return emailAction_(q, role);
    if (q.p === 'admin' && role === 'admin') return page_('Admin', 'Bat Signal HQ', q.t, '');
    if (GIFTS.indexOf(q.p) >= 0 && (role === q.p || role === 'admin')) {
      return page_(pageFile_(q.p), q.p === 'juice' ? 'JuiceTracker' : 'The Pun-nett Square', q.t, q.p, role === 'admin' ? 'karlo' : 'recipient');
    }
  } catch (err) {
    console.error(err);
    if (q.d) return text_('ERR ' + err.message);
    return note_('Something went wrong: ' + err.message);
  }
  return note_('🦇 Nothing to see here.');
}

/**
 * The same api, for game pages hosted outside Google (PAGES_URL, e.g. GitHub Pages).
 * Pages served by Apps Script break with "Sorry, unable to open the file" in a browser signed
 * into several Google accounts; a page hosted elsewhere calls here without any Google sign-in.
 * Body (sent as text/plain, so no CORS preflight): {"token":..,"action":..,"args":{..}}
 */
function doPost(e) {
  let res;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = { result: api(b.token, b.action, b.args) };
  } catch (err) {
    res = { error: err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/** The finished game page if it has been added (Page_juice / Page_puzzle), otherwise the stand-in. */
function pageFile_(g) {
  const name = 'Page_' + g;
  try { HtmlService.createHtmlOutputFromFile(name); return name; } catch (err) { return 'Standin'; }
}

function page_(file, title, token, gift, as) {
  const t = HtmlService.createTemplateFromFile(file);
  // Everything the page needs on first paint, so it shows something before it calls home.
  t.boot = JSON.stringify(gift ? bootFor_(gift, as) : { role: 'admin' }).replace(/</g, '\\u003c');
  t.token = token;
  const out = t.evaluate();
  if (prop_('TEST_COPY') === '1') {
    out.setContent(out.getContent().replace(/<body([^>]*)>/i, '<body$1><div role="note" style="position:fixed;z-index:2147483647;left:0;right:0;bottom:0;padding:6px 10px;background:#ffe14d;color:#1a1400;font:800 13px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none">🧪 TEST COPY: practice data, nothing here reaches the real gifts</div>'));
    title = '🧪 TEST ' + title;
  }
  return out
    .setTitle(title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

// ------------------------------------------------------------------ the shared record

function loadRec_(g) {
  if (IN_LOCK_) PROPS_ = null;                     // about to change it: read the latest, not this execution's copy
  const n = Number(prop_('REC_' + g + '_n') || 0);
  if (!n) return null;
  let json = '';
  for (let i = 0; i < n; i++) json += prop_('REC_' + g + '_' + i) || '';
  return JSON.parse(json);
}

function saveRec_(g, rec) {
  const json = JSON.stringify(rec);
  const parts = {};
  let n = 0;
  for (let i = 0; i < json.length; i += CHUNK) parts['REC_' + g + '_' + n++] = json.slice(i, i + CHUNK);
  const old = Number(prop_('REC_' + g + '_n') || 0);
  parts['REC_' + g + '_n'] = String(n);
  setProps_(parts);
  for (let i = n; i < old; i++) delProp_('REC_' + g + '_' + i);
  CacheService.getScriptCache().remove('LED_' + g);
}

/** Loads a gift's record and rolls it forward to today (midnight in Karlo's time zone). */
function current_(g) {
  const rec = loadRec_(g) || freshRec_(g);
  const want = dayIndex_(rec.start, today_());
  let guard = 0;
  if (g === 'juice') {
    while (rec.state.day < want && guard++ < 400) rec.state = JuiceRules.act(rec.state, 'nextDay');
  } else {
    const wasReady = !!rec.state.ready;
    while (rec.state.day < want + 1 && guard++ < 400) rec.state = PuzzleRules.nextDay(rec.state);
    if (rec.state.ready && !wasReady) rec.meta.readyAt = now_();   // a forgiven miss can finish the week overnight
  }
  // Letters the rules wrote overnight (e.g. "Delivered" for a juice left in progress) stay in the
  // page's inbox but are not emailed at midnight.
  if (guard) markMailed_(rec);
  return { rec, rolled: guard > 0 };
}

/** Runs one change under the lock, saves, and emails the letters it produced. */
function change_(g, fn) {
  return withLock_(() => {
    const cur = current_(g);
    const rec = cur.rec;
    const before = JSON.stringify(rec.state), wasReady = !!rec.state.ready;
    const res = fn(rec) || {};
    if (g === 'puzzle' && rec.state.ready && !wasReady) rec.meta.readyAt = now_();   // the box's one-off rainbow
    if (JSON.stringify(rec.state) !== before || cur.rolled || res.save) {
      if (g === 'juice') sendJuiceMail_(rec);
      saveRec_(g, rec);
    }
    return rec;
  });
}

function markMailed_(rec) {
  if (!rec.state.mail) return;
  rec.meta.mailed = rec.meta.mailed || [];
  ['drinker', 'maker'].forEach(w => rec.state.mail[w].forEach(m => { if (rec.meta.mailed.indexOf(m.id) < 0) rec.meta.mailed.push(m.id); }));
  rec.meta.mailed = rec.meta.mailed.slice(-120);
}

// ------------------------------------------------------------------ the box

function device_(q) {
  const g = giftForDevice_(q.d);
  if (!g) return text_('ERR unknown device');
  const cache = CacheService.getScriptCache();
  cache.put('SEEN_' + g, JSON.stringify({ at: Date.now(), fw: q.fw || '?', rssi: q.rssi || '?' }), 21600);
  if (q.boot) {   // the box just started: keep the last few reasons for the control page
    const why = { 1: 'power on', 3: 'restart', 4: 'crash', 5: 'crash', 6: 'watchdog', 7: 'watchdog', 9: 'power dip', 12: 'reset button' }[q.boot] || 'start ' + q.boot;
    const old = JSON.parse(cache.get('BOOTS_' + g) || '[]');
    cache.put('BOOTS_' + g, JSON.stringify([{ at: Date.now(), why }].concat(old).slice(0, 5)), 21600);
  }

  if (q.press === 'short' || q.press === 'long') {
    change_(g, rec => {
      const pid = String(q.pid || '');
      if (pid && rec.meta.pids.indexOf(pid) >= 0) return;          // a retry of a press we already have
      if (pid) rec.meta.pids = rec.meta.pids.concat(pid).slice(-20);
      press_(g, rec);
      return { save: true };
    });
  }
  let line = cache.get('LED_' + g);
  if (!line) {
    let rec = current_(g);
    if (rec.rolled) rec = { rec: change_(g, () => ({ save: true })) };   // first poll after midnight saves the new day
    line = ledLine_(g, rec.rec);
    cache.put('LED_' + g, line, LED_CACHE_S);
  }
  let body = boxLine_(g, line, q.fw);
  if (cache.get('OTA_' + g)) { body += '\nupdate'; cache.remove('OTA_' + g); }
  return text_(body);
}

function ledLine_(g, rec) {
  const ov = (getConfig_()[g] || {}).override;
  if (ov && (!ov.until || ov.until > Date.now())) return 'v1 ' + [ov.pattern, ov.r, ov.g, ov.b, ov.period].join(' ');
  const name = g === 'juice' ? juiceLook_(rec.state, rec.meta) : puzzleLook_(rec.state, rec.meta);
  const fx = g === 'puzzle' ? puzzleFx_(rec.state, rec.meta) : '';
  return 'v1 ' + (LOOKS[name] || LOOKS.off).join(' ') + (fx ? '\n' + fx : '');
}

/** The light line as one box gets it: v7+ boxes dim everything themselves (their own flashes too),
 *  so they get the brightness as a 6th number; older boxes get the colour already dimmed. */
function boxLine_(g, line, fw) {
  const pct = Math.max(5, Math.min(100, Number((getConfig_()[g] || {}).bright) || 100));
  let [look, fx] = line.split('\n');
  if (fx && !(Number(fw) >= 10)) {   // boxes before v10 can't play one-off shows: the old steady look while it's fresh
    if (!/ angry$/.test(fx)) look = 'v1 ' + LOOKS[/ solved$/.test(fx) ? 'greenBreathe' : 'party'].join(' ');
    fx = '';
  }
  const p = look.split(' ');   // v1 pattern r g b period
  const out = Number(fw) >= 7 ? look + ' ' + pct : ['v1'].concat(dim_(p.slice(1), pct)).join(' ');
  return fx ? out + '\n' + fx : out;
}

/** Brightness (Setup tab, % per box) scales the colour; a channel that was on never drops to 0, so the hue holds. */
function dim_(look, pct) {
  const k = Math.max(5, Math.min(100, Number(pct) || 100)) / 100;
  if (k === 1) return look;
  return look.map((v, i) => i >= 1 && i <= 3 && v ? Math.max(1, Math.round(v * k)) : v);
}

/** The button. Juice: opens the juice bar (the rules write the email). Puzzle: unlocks today's case and emails the link. */
function press_(g, rec) {
  const now = now_();
  rec.meta.pressedAt = now;
  if (g === 'juice') {
    const s = rec.state;
    if (!s.order && s.light === 'pressed') return;   // already pressed and waiting to play: no second "bar is open" email
    rec.state = JuiceRules.act(s, 'press');
    return;
  }
  if (rec.state.pressed && !rec.state.today) rec.meta.angryAt = now;   // pressed again, case still waiting: siren, blue restarts
  rec.state = PuzzleRules.press(rec.state);
  const quiet = rec.meta.lastAlert && now - rec.meta.lastAlert < ALERT_COOLDOWN_S * 1000;
  if (!quiet) { rec.meta.lastAlert = now; sendPuzzleLetter_(rec); }
}

// ------------------------------------------------------------------ what pages can do

// Who may do what. 'nextDay', 'reset' and the mockup-only actions are never accepted from a page:
// the calendar moves days, and Karlo's control page starts a gift over.
const JUICE_BEN = ['order', 'cancel', 'settle', 'bought', 'sign', 'stampAll', 'nudge', 'wish', 'unwish', 'play', 'read', 'seen'];
const JUICE_KARLO = ['start', 'missing', 'restock', 'deliver', 'veto', 'log', 'count', 'unlog', 'fridge', 'stock', 'read', 'seen', 'press'];
const PUZZLE_PLAYER = ['mid', 'warm', 'solve', 'claim', 'redeem'];
const PUZZLE_KARLO = PUZZLE_PLAYER.concat(['press']);

/** Called by the pages: api(token, action, args). */
function api(token, action, args) {
  const role = roleFor_(token);
  if (!role) throw new Error('This link has expired. Ask Karlo for a new one!');
  args = args || {};
  if (role === 'admin' && String(action).indexOf('admin') === 0) return adminApi_(action, args);
  if (action === 'emailDo') {
    if (role !== 'admin' || args.p !== 'juice') throw new Error('That link only works from Karlo\'s email.');
    return { msg: emailDo_(args) };
  }
  const g = role === 'admin' ? args.gift : role;
  if (GIFTS.indexOf(g) < 0) throw new Error('Which gift?');
  const as = role === 'admin' ? 'karlo' : 'recipient';

  if (action === 'state') return bootFor_(g, as);
  if (action !== 'act') throw new Error('Unknown request: ' + action);

  const type = String(args.type || '');
  change_(g, rec => {
    if (g === 'juice') {
      const allowed = as === 'karlo' ? JUICE_KARLO.concat(JUICE_BEN) : JUICE_BEN;
      if (allowed.indexOf(type) < 0) throw new Error('Not allowed: ' + type);
      if (type === 'press') return press_(g, rec);
      if ((type === 'read' || type === 'seen') && as !== 'karlo' && (args.data || {}).who !== 'drinker') throw new Error('Not allowed');
      const before = rec.state.ledger.length;
      rec.state = JuiceRules.act(rec.state, type, args.data);
      if (rec.state.ledger.length > before && ['deliver', 'log', 'count', 'settle'].indexOf(type) >= 0) rec.meta.deliveredAt = now_();
      return;
    }
    const allowed = as === 'karlo' ? PUZZLE_KARLO : PUZZLE_PLAYER;
    if (allowed.indexOf(type) < 0) throw new Error('Not allowed: ' + type);
    puzzleAct_(rec, type, args.data || {});
  });
  return bootFor_(g, as);
}

function puzzleAct_(rec, type, d) {
  const s = rec.state;
  if (type === 'press') return press_('puzzle', rec);
  if (type === 'mid') {                                           // today's half-played case, so a reload resumes
    if (s.pressed && !s.today && JSON.stringify(d.g || null).length < 6000) rec.state = Object.assign({}, s, { mid: { day: s.day, g: d.g } });
    return;
  }
  if (type === 'warm') { if (s.pressed) rec.state = PuzzleRules.warmedUp(s); return; }   // day 1's guided warm-up: scores nothing, uses no day
  if (type === 'solve') {
    if (!s.pressed) throw new Error('Press the button first.');
    if (s.today || PuzzleRules.allPlayed(s)) return;              // counts once a day, at most
    const r = d.result || {};
    const result = { ci: s.next, total: Math.max(0, Math.min(1000, Number(r.total) || 0)) };
    Object.keys(r).forEach(k => { if (!(k in result) && JSON.stringify(r[k]).length < 2000) result[k] = r[k]; });
    rec.state = PuzzleRules.solveToday(s, result);
    rec.meta.solvedAt = now_();
    return;
  }
  if (type === 'claim') { if (s.ready) rec.state = Object.assign({}, s, { stage: 'reward' }); return; }
  if (type === 'redeem') {
    if (!s.ready) throw new Error('The week isn\'t finished yet.');
    const choice = d.choice === 'next game' ? 'next game' : 'game day';
    rec.state = PuzzleRules.redeem(s, choice);
    mail_('karlo', `🎟️ ${who_('puzzle')} redeemed the week's reward: ${choice}`,
      `${who_('puzzle')} kept a whole week of The Pun-nett Square going and chose: ${choice}.\n\nTime to make it happen.`,
      [['Open the control page', links_().admin]]);
  }
}

/** What a page gets: its state, names, today's date. */
function bootFor_(g, as) {
  let rec = current_(g);
  if (rec.rolled) rec = { rec: change_(g, () => ({ save: true })) };
  const cfg = getConfig_();
  return { gift: g, role: as, state: rec.rec.state, start: rec.rec.start, today: today_(), tz: cfg.tz,
           people: { maker: cfg.names.karlo, drinker: cfg.names.juice, player: cfg.names.puzzle } };
}

// ------------------------------------------------------------------ one-tap links in Karlo's emails

function emailAction_(q, role) {
  if (role !== 'admin' || q.p !== 'juice') return note_('That link only works from Karlo\'s email.');
  return note_(emailDo_(q), [['Open the juice desk', links_().juice.desk]]);
}

/** One-tap answers from Karlo's emails (start an order, count a juice). Returns what to tell him. */
function emailDo_(q) {
  let msg = '';
  change_('juice', rec => {
    const s = rec.state, o = s.order;
    if (q.do === 'start') {
      if (!o || String(o.no) !== String(q.no)) { msg = 'That order is already closed.'; return; }
      if (o.status !== 'waiting') { msg = 'Already answered (' + o.status + ').'; return; }
      rec.state = JuiceRules.act(s, 'start');
      msg = `✅ ${who_('juice')} now knows the ${o.name} is in progress. The box is breathing amber.`;
    } else if (q.do === 'count') {
      const before = s.ledger.length;
      rec.state = JuiceRules.act(s, 'count', q.id);
      if (rec.state.ledger.length > before) { rec.meta.deliveredAt = now_(); msg = '📒 Counted. It\'s in the ledger.'; }
      else msg = 'Already counted.';
    } else msg = 'Unknown action.';
  });
  return msg;
}

// ------------------------------------------------------------------ emails

function sendJuiceMail_(rec) {
  rec.meta.mailed = rec.meta.mailed || [];
  const s = rec.state;
  ['maker', 'drinker'].forEach(w => {
    s.mail[w].slice().reverse().forEach(m => {
      if (rec.meta.mailed.indexOf(m.id) >= 0) return;
      const L = juiceLetter_(m);
      // Marked as sent only when it went (or there's no address to send to), so a failed send is retried on the next change.
      if (!L || mail_(w === 'drinker' ? 'juice' : 'karlo', L.subject, L.body, L.buttons)) rec.meta.mailed.push(m.id);
    });
  });
  rec.meta.mailed = rec.meta.mailed.slice(-120);
}

/** The same letters as the page's mockup inbox (src/parts.jsx), as real emails. */
function juiceLetter_(m) {
  const R = JuiceRules, L = links_(), D = who_('juice'), M = getConfig_().names.karlo, o = m.order || {};
  const page = L.juice.portal, desk = L.juice.desk;
  const act = (what, extra) => `${desk}&do=${what}${extra || ''}`;
  const extras = o.extras ? Object.keys(o.extras).filter(id => o.extras[id] > 0).map(id => R.amount(id, o.extras[id])) : [];
  const recipe = o.items ? R.recipe(o).concat(extras).map(x => '• ' + x).join('\n') : '';
  const note = o.crushed ? `${D} ran out of time, so the press squeezed everything in the crate into one glass. Good luck.` : (o.items ? R.warning(o.items, o.ginger) || '' : '');
  switch (m.type) {
    case 'open': return { subject: 'The juice bar is open', body: `You pressed the button. Now tell ${M} what you want by playing for it.`, buttons: [['Make my juice', page]] };
    case 'order': return { subject: `Juice request: ${o.name}`,
      body: `${D} wants a ${o.name}. ${note}\n\n${recipe}`,
      buttons: [['Juice in progress', act('start', '&no=' + o.no)], ['Missing ingredients', desk]] };
    case 'making': return { subject: `${o.name} is in progress`, body: `${M} is on it. The juicer is loud. That is how you know it's real.`, buttons: [['Track it', page]] };
    case 'missing': return { subject: `Production halted: ${R.list(o.missing || [])}`,
      body: `${M} can't make your ${o.name} without ${R.list(o.missing || [])}. It's your juice, so it's your grocery order.`,
      buttons: (o.missing || []).map(id => ['Find ' + R.nameOf(id).toLowerCase() + ' on Amazon', R.buyLink(id)]).concat([['I bought them', page]]) };
    case 'bought': return { subject: `${D} bought the ${R.list(o.missing || [])}`, body: `When the groceries land, tap Restocked and the ${o.name} order carries on by itself.`, buttons: [['Open the juice desk', desk]] };
    case 'delivered': return { subject: `Delivered: ${o.name}`, body: 'It\'s in your hands. Company policy says you sign for it.', buttons: [['Sign for it', page]] };
    case 'closed': {
      const why = { cancel: `${D} poured this one out before you answered.`, stale: `${D} says it never arrived, so the order is closed.`, new: `${D} pressed the button for a new juice, so this older order is closed.` }[m.why] || '';
      return { subject: `Did you make the ${o.name}?`, body: `${why} If you made it anyway, count it.`, buttons: [['Count it', act('count', '&id=' + encodeURIComponent(m.id))]] };
    }
    case 'empty': return { subject: 'The fridge is too empty to juice', body: `${D} wants to play, but there aren't two ingredients ticked. Tick what you have, or go shopping.`, buttons: [['Check the fridge', desk]] };
    case 'vetoed': return { subject: `${o.name} has been vetoed`, body: `${M} used this month's only veto. You can order again, and the next one can't be refused.`, buttons: [['Order something else', page]] };
    case 'signed': {
      const REV = ['Exquisite', 'Drank it standing up', `Better than the $${R.SAVED} one`];
      return { subject: `Signed for: ${o.name}`, body: `${m.review == null ? `${D} says it arrived.` : `${D}'s review: "${REV[m.review] || ''}".`} It's in the ledger for good. That's $${R.SAVED} saved.`, buttons: [['See the ledger', desk]] };
    }
  }
  return null;
}

/** The puzzle email after a press: the same wording as the page's tester inbox (src/App.jsx). */
function sendPuzzleLetter_(rec) {
  const s = rec.state, P = PuzzleRules, caseNo = Math.max(s.next, 1);   // real cases count from 1; case 0 is the warm-up
  const L = s.ready ? ['You kept a week going. Claim your reward', 'Seven days, and the square held. Something is waiting for you.', 'Claim it']
    : s.today ? [`Case ${caseNo - 1} is already closed`, `One case a day. You scored ${s.today.total} today. A fresh one unlocks tomorrow.`, 'See today\'s result']
    : P.allPlayed(s) ? ['No new case today', 'Every case so far is closed. More are being made. Your week is on hold, not lost.', 'Open the page']
    : s.carry ? ['Your case is still open', 'You started it before midnight, so it counts for today. Pick up where you left off.', 'Open your case']
    : P.tutorialDone(s) ? [`Case ${caseNo} is ready`, 'Nine words, two sets of parents, one kid who does not belong. Fresh off the press.', 'Open today\'s puzzle']
    : ['Your first case is ready', 'A guide walks you through a warm-up first, then you get the real one.', 'Open today\'s puzzle'];
  mail_('puzzle', L[0], L[1], [[L[2], links_().puzzle.portal]]);
}

/** to: 'karlo' | 'juice' | 'puzzle' (the two recipients). Skips quietly if that address isn't set. */
function mail_(to, subject, body, buttons) {
  const cfg = getConfig_();
  const addr = to === 'karlo' ? (cfg.emails.karlo || Session.getEffectiveUser().getEmail()) : cfg.emails[to];
  if (!addr) { console.log('No email set for ' + to + ': ' + subject); return true; }
  buttons = buttons || [];
  const from = to === 'karlo' ? 'Bat Signal 🦇' : to === 'puzzle' ? 'The Pun-nett Square' : 'JuiceTracker';
  const btns = buttons.map(b => `<p style="margin:10px 0"><a href="${esc_(b[1])}" style="display:inline-block;background:#1b1b1f;color:#fff;padding:13px 20px;border-radius:12px;text-decoration:none;font-weight:700">${esc_(b[0])}</a></p>`).join('');
  try {
    MailApp.sendEmail({
      to: addr, subject: (prop_('TEST_COPY') === '1' ? '[TEST] ' : '') + subject, name: from,
      body: body + '\n\n' + buttons.map(b => b[0] + ': ' + b[1]).join('\n'),
      htmlBody: `<div style="font:16px/1.45 system-ui,-apple-system,sans-serif;max-width:520px">${esc_(body).replace(/\n/g, '<br>')}${btns}</div>`,
    });
    return true;
  } catch (err) {
    console.error('Mail failed: ' + err);
    const c = CacheService.getScriptCache();   // shown on the control page
    c.put('MAILFAIL', JSON.stringify([{ at: Date.now(), to, subject, err: String(err.message || err).slice(0, 160) }].concat(JSON.parse(c.get('MAILFAIL') || '[]')).slice(0, 5)), 21600);
    return false;
  }
}

// ------------------------------------------------------------------ Karlo's control page

function adminApi_(action, a) {
  const cfg = getConfig_();
  const save = c => setProps_({ CONFIG: JSON.stringify(c) });
  if (action === 'adminSettings') {
    ['karlo', 'juice', 'puzzle'].forEach(k => {
      if (a.names && a.names[k]) cfg.names[k] = String(a.names[k]).slice(0, 30);
      if (a.emails && k in a.emails) cfg.emails[k] = String(a.emails[k] || '').trim().slice(0, 200);
    });
    if (a.tz) {
      const tz = String(a.tz).trim().slice(0, 60);
      try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch (e) { throw new Error('Unknown time zone "' + tz + '". Use a name like America/Los_Angeles.'); }
      cfg.tz = tz;
    }
    if (a.webapp != null && String(a.webapp).trim()) {
      const w = webAppUrl_(a.webapp);
      if (!w) throw new Error('That isn\'t a web app address. Copy the Web app URL from Deploy → Manage deployments (it ends in /exec).');
      if (w.dev) throw new Error('That is the /dev test address, which only works for you. Use the Web app URL ending in /exec.');
      setProps_({ WEBAPP_URL: w.url });
    }
    if (a.bright) GIFTS.forEach(g => {
      if (a.bright[g] != null) { cfg[g].bright = Math.max(5, Math.min(100, Math.round(Number(a.bright[g]) || 100))); CacheService.getScriptCache().remove('LED_' + g); }
    });
    if (a.pages != null) {
      const v = String(a.pages).trim();
      if (!v) delProp_('PAGES_URL');
      else {
        if (!/^https:\/\/[^\s?#]+$/.test(v)) throw new Error('The game pages address should look like https://you.github.io/bat-signals/');
        setProps_({ PAGES_URL: v.replace(/\/?$/, '/') });
      }
    }
    save(cfg);
  } else if (action === 'adminOverride') {
    const g = a.gift; if (GIFTS.indexOf(g) < 0) throw new Error('Which gift?');
    if (!a.pattern || a.pattern === 'none') delete cfg[g].override;
    else cfg[g].override = { pattern: a.pattern, r: a.r | 0, g: a.g | 0, b: a.b | 0, period: (a.period | 0) || 3000, until: a.hours ? Date.now() + a.hours * 3600000 : 0 };
    save(cfg);
    CacheService.getScriptCache().remove('LED_' + g);
  } else if (action === 'adminOta') {
    if (GIFTS.indexOf(a.gift) < 0) throw new Error('Which gift?');
    CacheService.getScriptCache().put('OTA_' + a.gift, '1', 3600);
  } else if (action === 'adminTestMail') {
    if (['karlo', 'juice', 'puzzle'].indexOf(a.to) < 0) throw new Error('Which address?');
    if (a.to !== 'karlo' && !cfg.emails[a.to]) throw new Error('No email saved for that one yet.');
    if (!mail_(a.to, '🦇 Bat Signal test email', 'If you can read this, emails to this address work.', [])) throw new Error('Google refused to send it. See "Email problems" on this page.');
  } else if (action === 'adminStartOver') {
    if (GIFTS.indexOf(a.gift) < 0) throw new Error('Which gift?');
    if (a.confirm !== 'START OVER') throw new Error('Type START OVER to confirm.');
    withLock_(() => saveRec_(a.gift, freshRec_(a.gift)));
  } else if (action === 'adminClock') {                           // test copy only: move the calendar
    if (!testing_()) throw new Error('Only the test copy can change the date.');
    const shift = a.back ? 0 : Number(prop_('CLOCK_SHIFT_MS') || 0) + 86400000;
    setProps_({ CLOCK_SHIFT_MS: String(shift) });
    GIFTS.forEach(g => CacheService.getScriptCache().remove('LED_' + g));
  } else if (action !== 'adminView') throw new Error('Unknown request: ' + action);

  const cache = CacheService.getScriptCache();
  const out = { config: getConfig_(), links: links_(), mailLeft: MailApp.getRemainingDailyQuota(), today: today_(),
               mailFails: JSON.parse(CacheService.getScriptCache().get('MAILFAIL') || '[]'),
               webapp: prop_('WEBAPP_URL') || '', pages: prop_('PAGES_URL') || '', linksOk: linksOk_(), test: prop_('TEST_COPY') === '1', canTime: testing_(), shiftDays: Math.round(Number(prop_('CLOCK_SHIFT_MS') || 0) / 86400000) };
  GIFTS.forEach(g => {
    let cur = current_(g);
    if (cur.rolled) cur = { rec: change_(g, () => ({ save: true })) };
    const seen = cache.get('SEEN_' + g);
    const boots = JSON.parse(cache.get('BOOTS_' + g) || '[]');
    out[g] = { state: cur.rec.state, start: cur.rec.start, board: seen ? JSON.parse(seen) : null, boots, led: ledLine_(g, cur.rec),
               look: g === 'juice' ? juiceLook_(cur.rec.state, cur.rec.meta) : puzzleLook_(cur.rec.state, cur.rec.meta) };
  });
  out.juice.stats = JuiceRules.stats(out.juice.state);
  out.puzzle.shown = PuzzleRules.shown(out.puzzle.state);
  out.puzzle.week = PuzzleRules.WEEK;
  return out;
}

// ------------------------------------------------------------------ plumbing

// Script Properties allow ~50,000 reads a day on a personal account and each box polls
// every 15 s, so one execution reads them all once and keeps a copy.
let PROPS_ = null;
function props_() { return PROPS_ || (PROPS_ = PropertiesService.getScriptProperties().getProperties()); }
function prop_(k) { const v = props_()[k]; return v == null ? null : v; }
function setProps_(o) { PropertiesService.getScriptProperties().setProperties(o); Object.assign(props_(), o); }
function delProp_(k) { PropertiesService.getScriptProperties().deleteProperty(k); delete props_()[k]; }

// CLOCK_SHIFT_MS moves the calendar in the test copy and the local preview only; the live project ignores it.
function now_() { return Date.now() + (testing_() ? Number(prop_('CLOCK_SHIFT_MS') || 0) : 0); }
function today_() { return Utilities.formatDate(new Date(now_()), getConfig_().tz || 'America/Los_Angeles', 'yyyy-MM-dd'); }
function dayIndex_(a, b) {
  const t = s => { const p = s.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); };
  return Math.round((t(b) - t(a)) / 86400000);
}
function who_(g) { return getConfig_().names[g]; }

/**
 * The web app's public address. Apps Script often reports the editor-only /dev address (and on a
 * Workspace account a /a/<domain>/ form), which boards and signed-out people can't open. So the
 * /exec address from Deploy is saved on the control page (Script Properties, never in this code).
 */
function webAppUrl_(u) {
  const m = String(u || '').trim().match(/^https:\/\/script\.google\.com\/(?:a\/[^/]+\/|a\/macros\/[^/]+\/|macros\/)*(?:macros\/)?s\/([A-Za-z0-9_-]{20,})\/(exec|dev)\b/);
  return m ? { url: `https://script.google.com/macros/s/${m[1]}/${m[2]}`, dev: m[2] === 'dev' } : null;
}
function baseUrl_() {
  const saved = prop_('WEBAPP_URL');
  if (saved) return saved;
  const auto = webAppUrl_(ScriptApp.getService().getUrl());
  return auto ? auto.url : String(ScriptApp.getService().getUrl() || '');
}
function linksOk_() { return /\/exec$/.test(baseUrl_()); }

function links_() {
  const k = getKeys_();
  const url = baseUrl_();
  const out = { admin: `${url}?p=admin&t=${k.admin}` };
  // Game pages: hosted outside Google when PAGES_URL is set (see doPost); the box always talks to Google.
  const pages = prop_('PAGES_URL'), id = (url.match(/\/s\/([A-Za-z0-9_-]+)\/exec$/) || [])[1];
  const page = (g, t) => pages && id ? `${pages}?r=${id}&p=${g}&t=${t}` : `${url}?p=${g}&t=${t}`;
  GIFTS.forEach(g => out[g] = { portal: page(g, k['portal_' + g]), desk: page(g, k.admin), device: `${url}?d=${k['device_' + g]}` });
  return out;
}
function roleFor_(t) {
  if (!t) return null;
  const k = getKeys_();
  if (t === k.admin) return 'admin';
  return GIFTS.find(g => k['portal_' + g] === t) || null;
}
function giftForDevice_(d) { const k = getKeys_(); return GIFTS.find(g => k['device_' + g] === d) || null; }
// Every box poll needs the keys, so they're kept in the cache too (Script Properties reads are rationed).
function getKeys_() {
  const c = CacheService.getScriptCache(), hit = c.get('KEYS');
  if (hit) return JSON.parse(hit);
  const k = prop_('KEYS') || '{}';
  if (k !== '{}') c.put('KEYS', k, 600);
  return JSON.parse(k);
}
function getConfig_() {
  const c = Object.assign(defaultConfig_(), JSON.parse(prop_('CONFIG') || '{}'));
  GIFTS.forEach(g => c[g] = c[g] || {});
  return c;
}
let IN_LOCK_ = false;
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  IN_LOCK_ = true;
  try { return fn(); } finally { IN_LOCK_ = false; lock.releaseLock(); }
}
function rand_(n) {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function esc_(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function text_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT); }
function note_(msg, buttons) {
  const b = (buttons || []).map(x => `<p><a href="${esc_(x[1])}" target="_top" style="display:inline-block;background:#1b1b1f;color:#fff;padding:13px 20px;border-radius:12px;text-decoration:none;font-weight:700">${esc_(x[0])}</a></p>`).join('');
  return HtmlService.createHtmlOutput(`<div style="font:18px/1.45 system-ui,sans-serif;max-width:480px;margin:18vh auto;padding:0 18px;text-align:center"><p>${esc_(msg)}</p>${b}</div>`)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
