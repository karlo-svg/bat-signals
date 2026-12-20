/**
 * Bat Signals: the cloud half (Google Apps Script web app).
 *
 * One script runs both gifts:
 *   ?d=<deviceKey>            the boards poll this (plain text: what the light shows)
 *   ?p=juice&t=<token>        JuiceTracker portal (recipient)
 *   ?p=puzzle&t=<token>       Puzzle Summons portal (recipient)
 *   ?p=admin&t=<token>        Karlo's control page (phone friendly)
 *
 * First time: run setup() once from the editor, then Deploy → New deployment →
 * Web app, Execute as: Me, Who has access: Anyone. Open the admin link that
 * setup() printed (it's also in the log of showLinks()). Everything else,
 * names, alert email and coupons, is set from the admin page. Nothing personal
 * lives in this file.
 */

const GIFTS = ['juice', 'puzzle'];
const ALERT_COOLDOWN_S = 60;     // button mashing = one email per minute, tops
const LED_CACHE_S = 30;

// ------------------------------------------------------------------ content

const JUICE_STAGES = [
  { key: 'received',  title: 'Order received',               blurb: 'A phone has buzzed. Destiny is in motion.', icon: '📟' },
  { key: 'selected',  title: 'Oranges personally selected',  blurb: 'Each orange was interviewed. Only the juiciest made the cut.', icon: '🍊' },
  { key: 'squeezing', title: 'Squeezing at 110% effort',     blurb: 'Forearms engaged. Grunting audible from the street.', icon: '💪' },
  { key: 'ice',       title: 'Ice consulted',                blurb: 'The ice was asked for its opinion. It said "cold".', icon: '🧊' },
  { key: 'qc',        title: 'Quality control',              blurb: 'One respectful sip. A single approving nod.', icon: '🧐' },
  { key: 'enroute',   title: 'En route (on foot)',           blurb: 'Walking carefully. Not spilling. Mostly.', icon: '🚶' },
  { key: 'delivered', title: 'Delivered',                    blurb: 'Your juice has arrived. Please enjoy responsibly.', icon: '🥂' },
];

const COUPON_TYPES = [
  { key: 'shoulder', title: 'Shoulder rub',            fine: '5 minutes. Knots will be addressed.' },
  { key: 'neck',     title: 'Neck rescue',             fine: 'For staring-at-screens related injuries.' },
  { key: 'deluxe',   title: 'Deluxe backrub',          fine: '10 minutes. Includes listening to complaints about work.' },
  { key: 'feet',     title: 'Foot rub (negotiable)',   fine: 'Karlo reserves the right to counteroffer.' },
];

const PUZZLE_BADGES = [
  { key: 'edge',     title: 'Edge Piece Specialist',            icon: '🖼️' },
  { key: 'sky',      title: 'Found the Last Sky Piece',         icon: '☁️' },
  { key: 'under',    title: 'It Was Under The Box The Whole Time', icon: '📦' },
  { key: 'color',    title: 'Sorted By Color (Unnecessarily)',  icon: '🌈' },
  { key: 'accuse',   title: 'Accused The Box Of Missing Pieces', icon: '🕵️' },
  { key: 'snacks',   title: 'Snack Coordinator',                icon: '🍪' },
  { key: 'last',     title: 'Placed The Final Piece',           icon: '👑' },
  { key: 'owl',      title: 'Night Owl Puzzler',                icon: '🦉' },
];

// Light looks: [pattern, r, g, b, periodMs]
const LOOKS = {
  off:        ['off', 0, 0, 0, 3000],
  amber:      ['solid', 255, 110, 0, 3000],
  amberBreathe: ['breathe', 255, 110, 0, 2600],
  amberUrgent: ['blink', 255, 90, 0, 600],
  greenPulse: ['pulse', 0, 255, 40, 1400],
  greenBreathe: ['breathe', 0, 255, 40, 3200],
  greenSolid: ['solid', 0, 255, 40, 3000],
  blueBreathe: ['breathe', 30, 60, 255, 3600],
  pink:       ['breathe', 255, 20, 120, 2400],
  party:      ['rainbow', 0, 0, 0, 4000],
};

// ------------------------------------------------------------------ setup

function setup() {
  const p = PropertiesService.getScriptProperties();
  const keys = getKeys_();
  if (!keys.admin) {
    const k = { admin: rand_(24) };
    GIFTS.forEach(g => { k['portal_' + g] = rand_(16); k['device_' + g] = rand_(16); });
    p.setProperty('KEYS', JSON.stringify(k));
  }
  if (!p.getProperty('CONFIG')) p.setProperty('CONFIG', JSON.stringify(defaultConfig_()));
  GIFTS.forEach(g => { if (!p.getProperty('STATE_' + g)) saveState_(g, defaultState_(g)); });
  // Ask for mail permission now so the first press doesn't fail.
  MailApp.getRemainingDailyQuota();
  showLinks();
}

/** Prints every link. Re-run any time; deploy first so the URL is the /exec one. */
function showLinks() {
  const L = links_();
  Logger.log('Admin (bookmark on your phone): ' + L.admin);
  GIFTS.forEach(g => {
    Logger.log(g + ' portal: ' + L[g].portal);
    Logger.log(g + ' board link (paste into BatSignal-Setup): ' + L[g].device);
  });
}

/** New links for one gift (e.g. a portal link got forwarded around). */
function rotateKeys() {
  const k = getKeys_();
  GIFTS.forEach(g => { k['portal_' + g] = rand_(16); });
  PropertiesService.getScriptProperties().setProperty('KEYS', JSON.stringify(k));
  showLinks();
}

function defaultConfig_() {
  return {
    karloName: 'Karlo',
    alertEmail: '',          // blank = the Google account that runs this script
    juice: { name: 'Juice VIP', couponsPerRefill: 6 },
    puzzle: { name: 'Puzzle Partner' },
  };
}

function defaultState_(g) {
  if (g === 'juice') return {
    stage: -1, orderId: 0, double: false, orderedAt: 0, stageAt: [], karloNote: '',
    history: [], coupons: { left: 6, active: null, used: [] }, squeezeBest: 0, lastAlert: 0, spamCount: 0,
  };
  return {
    status: 'idle', urgent: false, requestedAt: 0, proposal: null, karloNote: '', updatedAt: 0,
    sessions: [], celebrateUntil: 0, daily: {}, lastAlert: 0, spamCount: 0,
  };
}

// ------------------------------------------------------------------ routing

function doGet(e) {
  const q = (e && e.parameter) || {};
  try {
    if (q.d) return device_(q);
    const role = roleFor_(q.t);
    if (q.p === 'admin' && role === 'admin') return page_('Admin', 'Bat Signal HQ', q.t);
    if (GIFTS.indexOf(q.p) >= 0 && (role === q.p || role === 'admin')) {
      return page_(q.p === 'juice' ? 'Juice' : 'Puzzle', q.p === 'juice' ? 'JuiceTracker™' : 'Puzzle Summons', q.t, q.p);
    }
  } catch (err) {
    console.error(err);
    if (q.d) return text_('ERR ' + err.message);
  }
  return HtmlService.createHtmlOutput('<p style="font:20px system-ui;text-align:center;margin-top:30vh">🦇 Nothing to see here.</p>');
}

function page_(file, title, token, gift) {
  const t = HtmlService.createTemplateFromFile(file);
  t.token = token;
  t.gift = gift || '';
  return t.evaluate()
    .setTitle(title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setFaviconUrl(file === 'Puzzle' ? 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f9e9/512.png'
                 : file === 'Juice' ? 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f34a/512.png'
                 : 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f987/512.png');
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

// ------------------------------------------------------------------ board endpoint

function device_(q) {
  const g = giftForDevice_(q.d);
  if (!g) return text_('ERR unknown device');
  const cache = CacheService.getScriptCache();
  cache.put('SEEN_' + g, JSON.stringify({ at: Date.now(), fw: q.fw || '?', rssi: q.rssi || '?' }), 21600);

  if (q.press === 'short' || q.press === 'long') {
    withLock_(() => press_(g, q.press === 'long', 'button'));
    cache.remove('LED_' + g);
  }
  let line = cache.get('LED_' + g);
  if (!line) {
    line = ledLine_(g, loadState_(g));
    cache.put('LED_' + g, line, LED_CACHE_S);
  }
  let body = line;
  if (cache.get('OTA_' + g)) { body += '\nupdate'; cache.remove('OTA_' + g); }
  return text_(body);
}

function ledLine_(g, s) {
  const cfg = getConfig_();
  const ov = (cfg[g] || {}).override;
  if (ov && (!ov.until || ov.until > Date.now())) return 'v1 ' + [ov.pattern, ov.r, ov.g, ov.b, ov.period].join(' ');
  const look = LOOKS[lookName_(g, s)] || LOOKS.off;
  return 'v1 ' + look.join(' ');
}

function lookName_(g, s) {
  const now = Date.now();
  if (g === 'juice') {
    if (s.stage === 0) return 'amber';
    if (s.stage >= 1 && s.stage <= 4) return 'amberBreathe';
    if (s.stage === 5) return 'greenPulse';
    if (s.stage === 6) return now - (s.stageAt[6] || 0) < 20 * 60000 ? 'greenBreathe' : 'off';
    if (s.coupons.active && s.coupons.active.status === 'accepted') return 'pink';
    return 'off';
  }
  if (s.celebrateUntil > now) return 'party';
  if (s.status === 'pending') return s.urgent ? 'amberUrgent' : 'amber';
  if (s.status === 'accepted' || s.status === 'onway') return 'greenPulse';
  if (s.status === 'proposed') return 'blueBreathe';
  if (s.status === 'scheduled') return 'greenBreathe';
  return 'off';
}

// ------------------------------------------------------------------ actions

/** Called by the pages: api(token, action, args) → fresh view. */
function api(token, action, args) {
  const role = roleFor_(token);
  if (!role) throw new Error('This link has expired. Ask for a new one!');
  args = args || {};
  const gift = role === 'admin' ? args.gift : role;
  const isAdmin = role === 'admin';

  if (action !== 'view') {
    withLock_(() => act_(gift, action, args, isAdmin));
    GIFTS.forEach(g => CacheService.getScriptCache().remove('LED_' + g));
  }
  return isAdmin ? adminView_() : view_(gift);
}

function act_(g, action, a, isAdmin) {
  const now = Date.now();
  const cfg = getConfig_();
  const recipient = (cfg[g] || {}).name || 'Someone';
  const adminOnly = () => { if (!isAdmin) throw new Error('Nice try. 😏'); };

  // ---------- recipient actions ----------
  if (action === 'order') return press_(g, !!a.double, 'portal');

  if (g === 'juice') {
    const s = loadState_('juice');
    if (action === 'rate') {
      if (s.stage !== 6) throw new Error('Nothing to rate yet!');
      const stars = Math.max(1, Math.min(5, Number(a.stars) || 5));
      const comment = String(a.comment || '').slice(0, 280);
      s.history.unshift({ id: s.orderId, at: s.orderedAt, double: s.double, stars, comment,
                          mins: Math.round((now - s.orderedAt) / 60000) });
      s.history = s.history.slice(0, 50);
      s.stage = -1; s.double = false; s.karloNote = '';
      saveState_('juice', s);
      alert_(`🍊 ${recipient} rated the juice ${'🍊'.repeat(stars)}`, `${stars}/5 oranges.\n\n"${comment || '(no comment, just vibes)'}"`);
      return;
    }
    if (action === 'coupon') {
      const type = COUPON_TYPES.find(c => c.key === a.type);
      if (!type) throw new Error('Unknown coupon.');
      if (s.coupons.active) throw new Error('One rub at a time, please.');
      if (s.coupons.left <= 0) throw new Error('Coupon book empty! Petition for a refill.');
      s.coupons.left--;
      s.coupons.active = { type: type.key, title: type.title, at: now, status: 'requested' };
      saveState_('juice', s);
      alert_(`💆 ${recipient} redeemed a coupon: ${type.title}`, `${type.fine}\n\nCoupons left: ${s.coupons.left}`);
      return;
    }
    if (action === 'squeeze') {
      const n = Math.max(0, Math.min(400, Math.floor(Number(a.score) || 0)));
      if (n > s.squeezeBest) { s.squeezeBest = n; saveState_('juice', s); }
      return;
    }
  }

  if (g === 'puzzle') {
    const s = loadState_('puzzle');
    if (action === 'acceptProposal') {
      if (s.status !== 'proposed') throw new Error('No proposal on the table.');
      s.status = 'scheduled'; s.updatedAt = now;
      saveState_('puzzle', s);
      alert_(`🧩 ${recipient} said yes to ${s.proposal.when}`, 'It\'s a puzzle date.');
      return;
    }
    if (action === 'declineProposal') {
      if (s.status !== 'proposed') throw new Error('No proposal on the table.');
      s.status = 'pending'; s.updatedAt = now; s.requestedAt = now;
      saveState_('puzzle', s);
      alert_(`🧩 ${recipient} rejected your proposed time`, `They want: ${String(a.note || 'sooner. Much sooner.').slice(0, 200)}`);
      return;
    }
    if (action === 'daily') {
      const day = String(a.day || '').slice(0, 10);
      const secs = Math.max(1, Math.floor(Number(a.secs) || 0));
      const moves = Math.max(1, Math.floor(Number(a.moves) || 0));
      const prev = s.daily[day];
      if (!prev || secs < prev.secs) s.daily[day] = { secs, moves };
      const days = Object.keys(s.daily).sort().slice(-120);
      const trimmed = {}; days.forEach(d => trimmed[d] = s.daily[d]); s.daily = trimmed;
      saveState_('puzzle', s);
      return;
    }
  }

  // ---------- Karlo's actions ----------
  adminOnly();
  if (action === 'settings') {
    const c = getConfig_();
    c.karloName = String(a.karloName || c.karloName).slice(0, 40);
    c.alertEmail = String(a.alertEmail || '').trim().slice(0, 200);
    c.juice.name = String(a.juiceName || c.juice.name).slice(0, 40);
    c.puzzle.name = String(a.puzzleName || c.puzzle.name).slice(0, 40);
    PropertiesService.getScriptProperties().setProperty('CONFIG', JSON.stringify(c));
    return;
  }
  if (action === 'override') {
    const c = getConfig_();
    if (!a.pattern || a.pattern === 'none') delete c[g].override;
    else c[g].override = { pattern: a.pattern, r: a.r | 0, g: a.g | 0, b: a.b | 0, period: a.period | 0 || 3000,
                           until: a.hours ? now + a.hours * 3600000 : 0 };
    PropertiesService.getScriptProperties().setProperty('CONFIG', JSON.stringify(c));
    return;
  }
  if (action === 'otaNow') {
    CacheService.getScriptCache().put('OTA_' + g, '1', 3600);
    return;
  }
  if (action === 'reset') { const fresh = defaultState_(g); const old = loadState_(g);
    // keep the scrapbook, clear the live bits
    if (g === 'juice') { fresh.history = old.history; fresh.coupons = old.coupons; fresh.squeezeBest = old.squeezeBest; }
    else { fresh.sessions = old.sessions; fresh.daily = old.daily; }
    saveState_(g, fresh); return; }

  if (g === 'juice') {
    const s = loadState_('juice');
    if (action === 'stage') {
      const to = Math.max(-1, Math.min(JUICE_STAGES.length - 1, Number(a.to)));
      if (to >= 0 && s.stage < 0) { s.orderId++; s.orderedAt = now; s.stageAt = []; }
      s.stage = to;
      if (to >= 0) s.stageAt[to] = now;
      if (a.note !== undefined) s.karloNote = String(a.note).slice(0, 200);
      saveState_('juice', s);
      return;
    }
    if (action === 'note') { s.karloNote = String(a.note || '').slice(0, 200); saveState_('juice', s); return; }
    if (action === 'couponStatus') {
      if (!s.coupons.active) return;
      if (a.status === 'done') {
        s.coupons.used.unshift(Object.assign({}, s.coupons.active, { doneAt: now }));
        s.coupons.used = s.coupons.used.slice(0, 40);
        s.coupons.active = null;
      } else s.coupons.active.status = a.status;
      saveState_('juice', s);
      return;
    }
    if (action === 'refill') { s.coupons.left += Number(a.n) || getConfig_().juice.couponsPerRefill; saveState_('juice', s); return; }
  }

  if (g === 'puzzle') {
    const s = loadState_('puzzle');
    if (action === 'accept') { s.status = 'accepted'; s.karloNote = String(a.note || '').slice(0, 200); s.updatedAt = now; saveState_('puzzle', s); return; }
    if (action === 'onway')  { s.status = 'onway'; s.karloNote = String(a.note || s.karloNote || '').slice(0, 200); s.updatedAt = now; saveState_('puzzle', s); return; }
    if (action === 'propose') {
      s.status = 'proposed'; s.proposal = { when: String(a.when || 'soon').slice(0, 80), note: String(a.note || '').slice(0, 200) };
      s.updatedAt = now; saveState_('puzzle', s); return;
    }
    if (action === 'complete') {
      s.sessions.unshift({
        at: now, name: String(a.name || 'Mystery puzzle').slice(0, 80), pieces: Number(a.pieces) || 0,
        badges: [].concat(a.badges || []).filter(k => PUZZLE_BADGES.some(b => b.key === k)),
        note: String(a.note || '').slice(0, 200),
      });
      s.sessions = s.sessions.slice(0, 100);
      s.status = 'idle'; s.urgent = false; s.proposal = null; s.karloNote = '';
      s.celebrateUntil = now + 10 * 60000; s.updatedAt = now;
      saveState_('puzzle', s); return;
    }
    if (action === 'deleteSession') { s.sessions.splice(Number(a.i), 1); saveState_('puzzle', s); return; }
  }
  throw new Error('Unknown action: ' + action);
}

/** A button press (from the board or the portal's backup button). */
function press_(g, isLong, via) {
  const s = loadState_(g);
  const cfg = getConfig_();
  const who = (cfg[g] || {}).name || 'Someone';
  const now = Date.now();
  let subject, body, upgrade = false;

  if (g === 'juice') {
    if (s.stage >= 0 && s.stage < 6) {
      // Already in progress: a long press upgrades to a double, a short press is just impatience.
      if (isLong && !s.double) { s.double = true; upgrade = true; subject = `🍊🍊 ${who} upgraded to a DOUBLE`; }
      else { s.spamCount++; subject = `🍊 ${who} is pressing the button again (×${s.spamCount})`; }
      body = 'Current stage: ' + JUICE_STAGES[s.stage].title;
    } else {
      s.stage = 0; s.orderId++; s.orderedAt = now; s.stageAt = [now]; s.double = isLong; s.spamCount = 0; s.karloNote = '';
      subject = isLong ? `🍊🍊 DOUBLE JUICE requested by ${who}` : `🍊 Juice requested by ${who}`;
      body = `Order #${s.orderId}${isLong ? ' (make it a double!)' : ''} via ${via}.`;
    }
  } else {
    if (s.status === 'pending') {
      if (isLong && !s.urgent) { s.urgent = true; upgrade = true; }
      s.spamCount++;
      subject = `🧩 ${who} is still summoning you (×${s.spamCount})${s.urgent ? ' — EMERGENCY' : ''}`;
    } else {
      s.status = 'pending'; s.urgent = isLong; s.requestedAt = now; s.proposal = null; s.spamCount = 0; s.karloNote = '';
      subject = isLong ? `🚨🧩 PUZZLE EMERGENCY from ${who}` : `🧩 ${who} summons the Puzzler`;
    }
    body = `Via ${via}. Accept or suggest another time from your control page.`;
    s.updatedAt = now;
  }

  const quiet = !upgrade && now - s.lastAlert < ALERT_COOLDOWN_S * 1000;   // upgrades always get through
  if (!quiet) s.lastAlert = now;
  saveState_(g, s);
  if (!quiet) alert_(subject, body);
}

// ------------------------------------------------------------------ views

function view_(g) {
  const cfg = getConfig_();
  const s = loadState_(g);
  const base = { gift: g, name: cfg[g].name, karloName: cfg.karloName, now: Date.now(), look: lookName_(g, s) };
  if (g === 'juice') {
    return Object.assign(base, {
      stages: JUICE_STAGES, couponTypes: COUPON_TYPES,
      stage: s.stage, orderId: s.orderId, double: s.double, orderedAt: s.orderedAt, stageAt: s.stageAt,
      karloNote: s.karloNote, history: s.history.slice(0, 12), totalOrders: s.history.length,
      avgStars: s.history.length ? s.history.reduce((t, h) => t + h.stars, 0) / s.history.length : 0,
      coupons: { left: s.coupons.left, active: s.coupons.active, usedCount: s.coupons.used.length },
      squeezeBest: s.squeezeBest, spamCount: s.spamCount,
    });
  }
  const badgeCounts = {};
  s.sessions.forEach(x => x.badges.forEach(b => badgeCounts[b] = (badgeCounts[b] || 0) + 1));
  return Object.assign(base, {
    status: s.status, urgent: s.urgent, requestedAt: s.requestedAt, proposal: s.proposal, karloNote: s.karloNote,
    updatedAt: s.updatedAt, sessions: s.sessions.slice(0, 30), totalSessions: s.sessions.length,
    totalPieces: s.sessions.reduce((t, x) => t + (x.pieces || 0), 0),
    streak: weekStreak_(s.sessions), badges: PUZZLE_BADGES, badgeCounts, daily: s.daily,
    celebrating: s.celebrateUntil > Date.now(), spamCount: s.spamCount,
  });
}

function adminView_() {
  const cache = CacheService.getScriptCache();
  const out = { config: getConfig_(), links: links_(), mailLeft: MailApp.getRemainingDailyQuota(), looks: Object.keys(LOOKS) };
  GIFTS.forEach(g => {
    out[g] = view_(g);
    const seen = cache.get('SEEN_' + g);
    out[g].board = seen ? JSON.parse(seen) : null;
    out[g].led = ledLine_(g, loadState_(g));
    if (g === 'juice') { const s = loadState_('juice'); out[g].couponsUsed = s.coupons.used.slice(0, 10); }
  });
  return out;
}

/** Consecutive weeks (Mon–Sun) with at least one puzzle, counting back from this week or last. */
function weekStreak_(sessions) {
  if (!sessions.length) return 0;
  const wk = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const weeks = new Set(sessions.map(x => wk(x.at)));
  const W = 7 * 86400000;
  let cur = wk(Date.now());
  if (!weeks.has(cur)) cur -= W;
  let n = 0;
  while (weeks.has(cur)) { n++; cur -= W; }   // DST shifts are absorbed by setHours(0) in wk()
  return n;
}

// ------------------------------------------------------------------ plumbing

function alert_(subject, body) {
  const cfg = getConfig_();
  const to = cfg.alertEmail || Session.getEffectiveUser().getEmail();
  const L = links_();
  try {
    MailApp.sendEmail({
      to, subject, name: 'Bat Signal 🦇',
      body: body + '\n\nControl page: ' + L.admin,
      htmlBody: `<div style="font:16px system-ui">${esc_(body).replace(/\n/g, '<br>')}` +
        `<p><a href="${L.admin}" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none">Open Bat Signal HQ</a></p></div>`,
    });
  } catch (err) { console.error('Mail failed: ' + err); }
}

function links_() {
  const k = getKeys_();
  const url = ScriptApp.getService().getUrl();
  const out = { admin: `${url}?p=admin&t=${k.admin}` };
  GIFTS.forEach(g => out[g] = { portal: `${url}?p=${g}&t=${k['portal_' + g]}`, device: `${url}?d=${k['device_' + g]}` });
  return out;
}

function roleFor_(t) {
  if (!t) return null;
  const k = getKeys_();
  if (t === k.admin) return 'admin';
  return GIFTS.find(g => k['portal_' + g] === t) || null;
}
function giftForDevice_(d) { const k = getKeys_(); return GIFTS.find(g => k['device_' + g] === d) || null; }
function getKeys_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('KEYS') || '{}'); }
function getConfig_() {
  const c = JSON.parse(PropertiesService.getScriptProperties().getProperty('CONFIG') || 'null') || defaultConfig_();
  GIFTS.forEach(g => c[g] = c[g] || {});
  return c;
}
function loadState_(g) {
  const raw = PropertiesService.getScriptProperties().getProperty('STATE_' + g);
  return Object.assign(defaultState_(g), raw ? JSON.parse(raw) : {});
}
function saveState_(g, s) { PropertiesService.getScriptProperties().setProperty('STATE_' + g, JSON.stringify(s)); }
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function rand_(n) {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function esc_(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function text_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT); }
