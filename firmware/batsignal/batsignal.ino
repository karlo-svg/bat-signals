/*
  Bat Signal: one button, one light, one very summonable Karlo.

  Same firmware for both gifts (JuiceTracker and Puzzle Summons). The board
  doesn't know which gift it is: its relay link carries a device key, and the
  relay decides what a press means and what the light should show.

  Button (the on-board BOOT button, GPIO0):
    short press          send a request ("juice please" / "puzzle time")
    long press (1.2 s+)  send the variant ("make it a double" / "puzzle emergency")
    hold 12 s, let go    forget the Wi-Fi only, reopen the setup hotspot (link kept)
    hold 30 s            forget everything, link included

  The button and the light run in their own task, so a press is never missed
  while the board is busy talking to the internet.

  Light (the on-board RGB LED): whatever the relay says, e.g. amber = order
  received, pulsing green = juice ready. Offline = slow dim red blink.

  Over-the-air updates: about once a day the board checks
  https://github.com/<GH_REPO>/releases/latest/download/version.txt and, if the
  number there is higher than FW_VERSION, downloads batsignal.bin from the same
  release over HTTPS (certificate-checked, MD5-checked). A new version has to
  reach the relay within 5 minutes of starting or it rolls back to the old one,
  and the old one then skips that version.

  Arduino IDE: "esp32 by Espressif" 4.0.0 and "WiFiManager" by tzapu.
  Board: ESP32S3 Dev Module, Flash Size 16MB, Partition Scheme
  "16M Flash (3MB APP/9.9MB FATFS)", PSRAM "OPI PSRAM". Upload over the port marked USB.
*/

#include <WiFi.h>
#include <WiFiManager.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Preferences.h>
#include <Update.h>
#include <esp_ota_ops.h>
#include "certs.h"
#include <esp_system.h>

// ---------------- settings ----------------
#define FW_VERSION 10                      // bump for every release
#define GH_REPO "karlo-svg/bat-signals"    // the only place updates come from
const int  BUTTON_PIN = 0;                 // BOOT button
const unsigned long LONG_PRESS_MS  = 1200;
const unsigned long RESET_HOLD_MS  = 12000;   // let go after 12 s: forget the Wi-Fi only (keeps the link)
const unsigned long WIPE_HOLD_MS   = 30000;   // keep holding to 30 s: forget everything (first 5 min after plugging in only)
const unsigned long WIPE_WINDOW_MS = 5UL * 60 * 1000;
const unsigned long PRESS_STALE_MS = 10UL * 60 * 1000;  // a press that couldn't be sent for 10 min is dropped
const unsigned long OFFLINE_SHOW_MS = 60UL * 1000;     // one failed poll isn't 'offline'
const unsigned long POLL_MS        = 15UL * 1000;
const unsigned long OTA_EVERY_MS   = 24UL * 60 * 60 * 1000;
const unsigned long OTA_FIRST_MS   = 2UL * 60 * 1000;
const unsigned long VERIFY_MS      = 5UL * 60 * 1000;   // new firmware must reach the relay by then
const unsigned long OFFLINE_REBOOT_MS = 5UL * 60 * 1000;
const unsigned long WIFI_KICK_MS   = 60UL * 1000;       // re-dial the router if auto-reconnect stalls
const int  MAX_UPDATE_TRIES = 3;                        // a version that rolls back this often is skipped for good
const char *SETUP_AP = "BatSignal-Setup";
const char *SETUP_PASS = "batsignal";                   // keeps neighbours off the setup hotspot (README)
// -------------------------------------------

Preferences prefs;
String relayUrl;           // full link incl. ?d=<device key>
String wifiSsid, wifiPass; // our own copy of the home network, so a restart never depends on the Wi-Fi driver's memory
int    ledPin = 48;
bool   swapRG = false;
String channel = "stable"; // "test" on the spare board

// ---- light state ----
enum Pattern { P_OFF, P_SOLID, P_BREATHE, P_PULSE, P_BLINK, P_RAINBOW, P_SPARKLE,
               P_FX_SOLVED, P_FX_REWARD, P_FX_BOTH, P_FX_ANGRY };   // one-off shows the relay asks for (v10)
volatile bool fxStarted = false;                         // a show began during this relay call
const unsigned long FX_RAINBOW_MS = 3000;                // reward: one quick rainbow
const unsigned long FX_SOLVED_MS  = 34500;               // solved: brighten 1.5 s, blink 3 s, fade out over 30 s
const unsigned long FX_ANGRY_MS   = 3000;                // pressed again with today's case unsolved: red/blue siren
struct Look { Pattern p; uint8_t r, g, b; uint16_t period; };
Look look = { P_OFF, 0, 0, 0, 3000 };
Look serverLook = look;
unsigned long overlayStart = 0, overlayMs = 0;   // short local animations (press feedback etc.); wrap-safe
Look overlay;

// ---- bookkeeping ----
bool online = false;
bool toldBoot = false;    // the relay has heard why we last started
unsigned long lastPoll = 0, lastOk = 0, lastOtaCheck = 0, bootMs = 0;
bool otaCheckedOnce = false, otaNow = false;
bool pendingVerify = false;
unsigned long wifiLostAt = 0;

// A press waiting to be delivered. Written by the button task, read by the
// network loop, so it's guarded. kind: 0 none, 1 short, 2 long.
// pressId lets the relay ignore a retry of a press it already received.
portMUX_TYPE pressMux = portMUX_INITIALIZER_UNLOCKED;
volatile int pendingKind = 0;
volatile uint32_t pressId = 0;
volatile bool sendNow = false;
volatile unsigned long pressAt = 0;      // when the waiting press was made
volatile bool setupDone = false;          // presses only count once the box is on its Wi-Fi
volatile bool resetting = false;          // a 12 s / 30 s reset is under way: hands off the Wi-Fi
portMUX_TYPE lookMux = portMUX_INITIALIZER_UNLOCKED;

// The core asks this at boot when a fresh update is waiting for approval.
// Returning true means "we'll decide later" (after the relay answers).
extern "C" bool verifyRollbackLater() { return true; }

// ===================== LED =====================
volatile uint8_t brightPct = 100;   // from the relay (Setup tab), kept across restarts
uint8_t dimCh(uint8_t v) { return (!v || brightPct >= 100) ? v : (uint8_t)max(1, v * brightPct / 100); }

void setRGB(uint8_t r, uint8_t g, uint8_t b) {
  r = dimCh(r); g = dimCh(g); b = dimCh(b);   // everything the box shows, its own flashes included
  if (swapRG) { uint8_t t = r; r = g; g = t; }
  rgbLedWrite(ledPin, r, g, b);
}

void hsv(float h, uint8_t &r, uint8_t &g, uint8_t &b) {
  float x = 1 - fabsf(fmodf(h / 60.0f, 2) - 1);
  float rr = 0, gg = 0, bb = 0;
  if (h < 60) { rr = 1; gg = x; } else if (h < 120) { rr = x; gg = 1; }
  else if (h < 180) { gg = 1; bb = x; } else if (h < 240) { gg = x; bb = 1; }
  else if (h < 300) { rr = x; bb = 1; } else { rr = 1; bb = x; }
  r = rr * 255; g = gg * 255; b = bb * 255;
}

void setLook(const Look &l) { portENTER_CRITICAL(&lookMux); look = l; portEXIT_CRITICAL(&lookMux); }

void render() {
  unsigned long t = millis();
  portENTER_CRITICAL(&lookMux);
  const bool inOverlay = t - overlayStart < overlayMs;
  const Look L = inOverlay ? overlay : look;
  const unsigned long e = t - overlayStart;   // how far into a one-off show
  portEXIT_CRITICAL(&lookMux);
  if (inOverlay && L.p == P_FX_ANGRY) {   // fast red/blue swap: nothing else the box does looks like it
    if ((e / 120) % 2) setRGB(0, 0, 255); else setRGB(255, 0, 0);
    return;
  }
  if (inOverlay && L.p >= P_FX_SOLVED) {
    unsigned long g = e;   // time into the green part
    if (L.p != P_FX_SOLVED) {   // reward / both start with the rainbow
      if (e < FX_RAINBOW_MS) { uint8_t r, gg, b; hsv((e % 1500) / 1500.0f * 360, r, gg, b); setRGB(r, gg, b); return; }
      if (L.p == P_FX_REWARD) { setRGB(0, 0, 0); return; }
      g = e - FX_RAINBOW_MS;
    }
    float k = g < 1500 ? g / 1500.0f                                  // brightens
            : g < 4500 ? (((g - 1500) / 250) % 2 ? 0.0f : 1.0f)       // blinks
            : g < FX_SOLVED_MS ? 1.0f - (g - 4500) / 30000.0f : 0;      // fades out over 30 s
    k = k * k;   // eyes see brightness on a curve: makes the fade look even
    setRGB(0, 255 * k, 40 * k);
    return;
  }
  uint16_t per = L.period ? L.period : 3000;
  float ph = (t % per) / (float)per;   // 0..1
  float k = 1;
  switch (L.p) {
    case P_OFF:     setRGB(0, 0, 0); return;
    case P_SOLID:   k = 1; break;
    case P_BREATHE: { float s = 0.5f - 0.5f * cosf(ph * 2 * PI); k = 0.06f + 0.94f * s * s; } break;
    case P_PULSE:   { // heartbeat: two quick beats then rest
      float a = ph < 0.12f ? sinf(ph / 0.12f * PI) : (ph > 0.2f && ph < 0.32f) ? sinf((ph - 0.2f) / 0.12f * PI) : 0;
      k = 0.08f + 0.92f * a; } break;
    case P_BLINK:   k = ph < 0.5f ? 1 : 0; break;
    case P_RAINBOW: { uint8_t r, g, b; hsv(ph * 360, r, g, b); setRGB(r, g, b); return; }
    case P_SPARKLE: { static unsigned long next = 0; static float lv = 0;
      if ((long)(t - next) >= 0) { lv = random(10, 100) / 100.0f; next = t + random(40, 160); }
      k = lv; } break;
  }
  setRGB(L.r * k, L.g * k, L.b * k);
}

void flash(Pattern p, uint8_t r, uint8_t g, uint8_t b, uint16_t period, unsigned long ms) {
  portENTER_CRITICAL(&lookMux);
  overlay = { p, r, g, b, period };
  overlayStart = millis(); overlayMs = ms;
  portEXIT_CRITICAL(&lookMux);
}
void clearFlash() { portENTER_CRITICAL(&lookMux); overlayMs = 0; portEXIT_CRITICAL(&lookMux); }

// Show something for a moment and wait for it (the UI task does the drawing).
void showFor(Pattern p, uint8_t r, uint8_t g, uint8_t b, uint16_t period, unsigned long ms) {
  flash(p, r, g, b, period, ms);
  delay(ms);
}

Pattern parsePattern(const String &s) {
  if (s == "solid") return P_SOLID;
  if (s == "breathe") return P_BREATHE;
  if (s == "pulse") return P_PULSE;
  if (s == "blink") return P_BLINK;
  if (s == "rainbow") return P_RAINBOW;
  if (s == "sparkle") return P_SPARKLE;
  return P_OFF;
}

// ===================== settings / setup portal =====================
// New home: forget the Wi-Fi and reopen BatSignal-Setup. The box keeps its link (and LED
// settings), so at the new home only the Wi-Fi needs entering. A press waiting from the old
// network is dropped, so it can't fire on the new one.
void wifiReset() {   // runs in the UI task, so it drives the LED itself
  Serial.println("restart: 12 s hold, forgetting Wi-Fi");
  resetting = true;
  prefs.putBool("needSetup", true);   // first: even if anything below fails, the next start opens the hotspot
  setRGB(0, 0, 255);
  prefs.remove("pend"); prefs.remove("pid");
  prefs.remove("ssid"); prefs.remove("pass");
  WiFiManager wm;
  wm.resetSettings();
  delay(1000);
  ESP.restart();
}

void factoryReset() {   // everything, link included: only after a 30 s hold
  Serial.println("restart: 30 s hold, forgetting everything");
  resetting = true;
  setRGB(255, 0, 0);
  prefs.clear();
  WiFiManager wm;
  wm.resetSettings();
  delay(1500);
  ESP.restart();
}

void loadPrefs() {
  relayUrl = prefs.getString("url", "");
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");
#ifdef RGB_BUILTIN
  ledPin = prefs.getInt("led", RGB_BUILTIN);
#else
  ledPin = prefs.getInt("led", 48);
#endif
  swapRG = prefs.getBool("swap", false);
  channel = prefs.getString("chan", "stable");
}

bool linkLooksRight(const String &u);

void startWifi() {
  WiFiManager wm;
  char ledBuf[6]; snprintf(ledBuf, sizeof ledBuf, "%d", ledPin > 48 ? ledPin - 49 : ledPin);   // RGB_BUILTIN is 49+pin on the S3
  WiFiManagerParameter pUrl("url", "Bat Signal link (from the control page, ends in ?d=...)", relayUrl.c_str(), 300);
  WiFiManagerParameter pLed("led", "LED pin (48, or 38 on some clones)", ledBuf, 4);
  WiFiManagerParameter pSwap("swap", "Swap red/green? (yes/no)", swapRG ? "yes" : "no", 4);
  WiFiManagerParameter pChan("chan", "Update channel (stable, or test on the spare board)", channel.c_str(), 8);
  wm.addParameter(&pUrl); wm.addParameter(&pLed); wm.addParameter(&pSwap); wm.addParameter(&pChan);
  wm.setTitle("Bat Signal");
  wm.setAPCallback([](WiFiManager *) { setLook({ P_SOLID, 0, 0, 60, 3000 }); });   // dim blue = setup mode
  wm.setConnectTimeout(30);
  wm.setConfigPortalTimeout(600);
  // Keep the link (and other fields) as soon as Save is tapped, even if the Wi-Fi then fails.
  static WiFiManagerParameter *fUrl, *fLed, *fSwap, *fChan;
  fUrl = &pUrl; fLed = &pLed; fSwap = &pSwap; fChan = &pChan;
  wm.setSaveParamsCallback([]() {
    String u = fUrl->getValue(); u.trim();
    if (linkLooksRight(u)) { relayUrl = u; prefs.putString("url", u); }
  });

  // The setup hotspot only opens for a board that has never been set up (or had its
  // Wi-Fi forgotten with a 12 s hold; the saved link is filled in on the form). A set-up board whose router is down just keeps
  // trying in the background: it must not broadcast a hotspot that anyone
  // nearby could use to change its settings, and it must not reboot while a
  // fresh update is on probation (a reboot then counts as a failed update).
  // The Wi-Fi driver has to be started before it can say whether a network is saved
  // (v1 asked too early, so every restart looked like a brand-new board). Boxes set up
  // with v3 or later also keep their own copy of the network, which is what we dial.
  WiFi.mode(WIFI_STA);
  bool haveWifi = wifiSsid.length() > 0 || wm.getWiFiIsSaved();
  bool configured = linkLooksRight(relayUrl) && haveWifi && !prefs.getBool("needSetup", false);
  bool ok;
  if (configured) {
    if (wifiSsid.length()) WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
    else WiFi.begin();                // set up by v1/v2: the driver's saved network
    unsigned long t0 = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t0 < 30000) delay(100);
    ok = true;                        // connected or not, carry on; loop() keeps re-dialling
  } else {
    ok = wm.startConfigPortal(SETUP_AP, SETUP_PASS);
    if (ok) prefs.remove("needSetup");
    // A poke at the button while the hotspot was open isn't a real press.
    portENTER_CRITICAL(&pressMux); pendingKind = 0; sendNow = false; portEXIT_CRITICAL(&pressMux);
    clearFlash();
  }

  String u = pUrl.getValue(); u.trim();
  if (u.length()) { relayUrl = u; prefs.putString("url", u); }
  int lp = String(pLed.getValue()).toInt();
  if (lp > 0 && lp < 49 && lp != (ledPin > 48 ? ledPin - 49 : ledPin)) { ledPin = lp; prefs.putInt("led", lp); }
  String sw = pSwap.getValue(); sw.toLowerCase();
  swapRG = sw.startsWith("y"); prefs.putBool("swap", swapRG);
  String ch = pChan.getValue(); ch.trim(); ch.toLowerCase();
  if (ch == "test" || ch == "stable") { channel = ch; prefs.putString("chan", ch); }

  if (!ok || !linkLooksRight(relayUrl)) {   // portal timed out, or the link pasted was wrong
    Serial.printf("restart: setup not finished (ok=%d, link ok=%d)\n", ok, linkLooksRight(relayUrl));
    delay(500);
    ESP.restart();
  }
  rememberWifi();
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);
  configTime(0, 0, "pool.ntp.org", "time.google.com");   // real time, for checking update certificates
}

// Once connected, keep our own copy of the network (see startWifi).
void rememberWifi() {
  if (WiFi.status() != WL_CONNECTED) return;
  String ss = WiFi.SSID(), pw = WiFi.psk();
  if (!ss.length() || (ss == wifiSsid && pw == wifiPass)) return;
  wifiSsid = ss; wifiPass = pw;
  prefs.putString("ssid", ss); prefs.putString("pass", pw);
}

// The board link must be the relay's https address with this box's ?d=<key>.
bool linkLooksRight(const String &u) {
  return u.startsWith("https://") && (u.indexOf("?d=") > 0 || u.indexOf("&d=") > 0);
}

// Router hiccup: auto-reconnect usually handles it; if it stalls, dial again.
void keepWifi() {
  if (resetting) return;
  if (WiFi.status() == WL_CONNECTED) { if (wifiLostAt || !wifiSsid.length()) rememberWifi(); wifiLostAt = 0; return; }
  unsigned long t = millis();
  if (!wifiLostAt) wifiLostAt = t;
  static unsigned long lastKick = 0;
  if (t - wifiLostAt > 20000 && t - lastKick > WIFI_KICK_MS) {
    lastKick = t;
    Serial.println("Wi-Fi lost, re-dialling");
    WiFi.disconnect();
    if (wifiSsid.length()) WiFi.begin(wifiSsid.c_str(), wifiPass.c_str()); else WiFi.begin();
  }
}

// ===================== relay =====================
String withParams(const String &extra) {
  String u = relayUrl;
  u += (u.indexOf('?') >= 0) ? "&" : "?";
  u += "fw=" + String(FW_VERSION) + "&rssi=" + String(WiFi.RSSI());
  if (!toldBoot) u += "&boot=" + String((int)esp_reset_reason());   // why the box last started, until the relay has it
  if (extra.length()) u += "&" + extra;
  return u;
}

bool wrongLink = false;   // the relay doesn't know this box's key: pasted the wrong link?

// Returns true if the relay answered with a valid status.
bool relayCall(const String &extra) {
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  client.setInsecure();   // the relay only ever returns a colour; see README "Known limits"
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);   // Apps Script redirects once
  http.setTimeout(15000);
  if (!http.begin(client, withParams(extra))) return false;
  int code = http.GET();
  String body = code == 200 ? http.getString() : "";
  http.end();
  if (code != 200) { Serial.printf("relay HTTP %d\n", code); return false; }

  // Body, line by line:
  //   v1 <pattern> <r> <g> <b> <periodMs>   what the light shows
  //   update                                 check for new firmware now
  //   fx <id> <solved|reward|both>           a one-off show, played once per id (kept across restarts)
  bool good = false;
  int start = 0;
  while (start < (int)body.length()) {
    int end = body.indexOf('\n', start); if (end < 0) end = body.length();
    String line = body.substring(start, end); line.trim(); start = end + 1;
    if (line.startsWith("v1 ")) {
      char pat[12] = {0}; int r = 0, g = 0, b = 0, per = 3000, br = 100;
      if (sscanf(line.c_str() + 3, "%11s %d %d %d %d %d", pat, &r, &g, &b, &per, &br) >= 4) {
        br = constrain(br, 5, 100);
        if (br != brightPct) { brightPct = br; prefs.putUChar("bright", br); }
        serverLook = { parsePattern(pat), (uint8_t)constrain(r, 0, 255), (uint8_t)constrain(g, 0, 255),
                       (uint8_t)constrain(b, 0, 255), (uint16_t)constrain(per, 200, 60000) };
        good = true;
        toldBoot = true;
      }
    } else if (line == "update") {
      otaNow = true;
    } else if (line.startsWith("fx ")) {
      int sp = line.indexOf(' ', 3);
      String id = sp > 0 ? line.substring(3, sp) : "", name = sp > 0 ? line.substring(sp + 1) : "";
      if (id.length() && id != prefs.getString("fx", "")) {
        prefs.putString("fx", id);
        Serial.printf("one-off show: %s\n", name.c_str());
        if (name == "solved") flash(P_FX_SOLVED, 0, 0, 0, 1000, FX_SOLVED_MS);
        else if (name == "reward") flash(P_FX_REWARD, 0, 0, 0, 1000, FX_RAINBOW_MS);
        else if (name == "both") flash(P_FX_BOTH, 0, 0, 0, 1000, FX_RAINBOW_MS + FX_SOLVED_MS);
        else if (name == "angry") flash(P_FX_ANGRY, 0, 0, 0, 1000, FX_ANGRY_MS);
        else name = "";   // a show this firmware doesn't know: skip it
        if (name.length()) fxStarted = true;
      }
    } else if (line.startsWith("ERR")) {
      Serial.println(line);
      if (line.indexOf("unknown device") >= 0) wrongLink = true;
    }
  }
  return good;
}

void markHealthy() {
  online = true;
  wrongLink = false;
  lastOk = millis();
  setLook(serverLook);
  if (pendingVerify) {
    esp_ota_mark_app_valid_cancel_rollback();
    pendingVerify = false;
    prefs.remove("tryVer");
    prefs.remove("badVer"); prefs.remove("badCnt");
    Serial.println("New firmware confirmed healthy.");
    showFor(P_RAINBOW, 0, 0, 0, 1500, 1500);   // little celebration after an update
  }
}

void poll() {
  portENTER_CRITICAL(&pressMux);
  int kind = pendingKind; uint32_t id = pressId;
  portEXIT_CRITICAL(&pressMux);

  if (kind && millis() - pressAt > PRESS_STALE_MS) {   // couldn't be sent for 10 min: too late to mean "now"
    portENTER_CRITICAL(&pressMux); if (pressId == id) pendingKind = 0; portEXIT_CRITICAL(&pressMux);
    prefs.remove("pend"); prefs.remove("pid");
    clearFlash();
    Serial.println("dropped a press that was too old to send");
    kind = 0;
  }
  if (kind) {
    String q = String("press=") + (kind == 2 ? "long" : "short") + "&pid=" + String(id);
    fxStarted = false;
    if (relayCall(q)) {
      portENTER_CRITICAL(&pressMux);
      if (pressId == id) pendingKind = 0;   // a newer press arrived meanwhile? keep that one
      portEXIT_CRITICAL(&pressMux);
      if (pendingKind == 0) { prefs.remove("pend"); prefs.remove("pid"); }
      markHealthy();
      if (!fxStarted)   // the relay's own show (e.g. the angry siren) is the answer this time
        flash(P_BLINK, serverLook.r ? serverLook.r : 255, serverLook.g ? serverLook.g : 255,
              serverLook.b ? serverLook.b : 255, 300, 1500);   // "got it" in the new status colour
    } else {
      online = millis() - lastOk < OFFLINE_SHOW_MS;
      flash(P_BLINK, 255, 0, 0, 250, 1500);   // red blinks: couldn't send, will keep trying
    }
    return;
  }
  if (relayCall("")) { markHealthy(); Serial.printf("poll ok, heap %u, loop stack left %u\n", ESP.getFreeHeap(), uxTaskGetStackHighWaterMark(nullptr)); }
  else { online = millis() - lastOk < OFFLINE_SHOW_MS; Serial.println("poll failed"); }
}

// Called from the button task.
void queuePress(bool isLong) {
  portENTER_CRITICAL(&pressMux);
  if (!(pendingKind == 2 && !isLong)) pendingKind = isLong ? 2 : 1;   // never downgrade a waiting long press
  pressId = esp_random();
  pressAt = millis();
  sendNow = true;
  portEXIT_CRITICAL(&pressMux);
}

// ===================== button =====================
unsigned long pressStart = 0;
bool wasDown = false, longCue = false;

void handleButton() {
  if (resetting) return;
  bool down = digitalRead(BUTTON_PIN) == LOW;
  unsigned long t = millis();
  if (down && !wasDown) { pressStart = t; longCue = false; }
  if (down) {
    unsigned long held = t - pressStart;
    bool wipeAllowed = t - bootMs < WIPE_WINDOW_MS;   // something leaning on the button later can't wipe the link
    if (held > WIPE_HOLD_MS && wipeAllowed) factoryReset();
    if (held > LONG_PRESS_MS && !longCue) {   // "you've got a double": quick double flash
      longCue = true;
      flash(P_BLINK, 255, 255, 255, 220, 440);
    }
    if (held > RESET_HOLD_MS + 10000 && wipeAllowed) flash(P_BLINK, 255, 0, 0, 300, 200);    // nearly 30 s: let go now or it forgets the link too
    else if (held > RESET_HOLD_MS) flash(P_SOLID, 0, 0, 255, 400, 200);    // past 12 s: let go = new Wi-Fi
    else if (held > 5000) flash(P_BLINK, 0, 0, 255, 400, 200);   // keep holding = getting into reset territory
  }
  if (!down && wasDown) {
    unsigned long held = t - pressStart;
    if (held >= 40 && held < 5000 && setupDone) {   // 5-12 s = changed their mind about a reset: no press
      queuePress(held >= LONG_PRESS_MS);
      flash(P_SPARKLE, 255, 220, 160, 0, 60000);   // "sending..." until the relay answers
    } else if (held >= RESET_HOLD_MS) {
      wifiReset();
    }
  }
  wasDown = down;
}

// Button + light, every 15 ms, on the other core from Wi-Fi work.
void uiTask(void *) {
  for (;;) { handleButton(); render(); vTaskDelay(pdMS_TO_TICKS(15)); }
}

// ===================== over-the-air updates =====================
String otaBase() {
  if (channel == "test") return "https://github.com/" GH_REPO "/releases/download/test/";
  return "https://github.com/" GH_REPO "/releases/latest/download/";
}

bool httpsGet(HTTPClient &http, WiFiClientSecure &client, const String &url) {
  client.setCACert(OTA_ROOT_CAS);
  http.setFollowRedirects(HTTPC_FORCE_FOLLOW_REDIRECTS);   // GitHub sends assets via a CDN
  http.setTimeout(20000);
  if (!http.begin(client, url)) return false;
  int code = http.GET();
  if (code != 200) { Serial.printf("OTA HTTP %d for %s\n", code, url.c_str()); http.end(); return false; }
  return true;
}

void checkForUpdate() {
  if (WiFi.status() != WL_CONNECTED || pendingVerify) return;
  WiFiClientSecure client; HTTPClient http;
  if (!httpsGet(http, client, otaBase() + "version.txt")) return;
  String v = http.getString(); http.end();
  v.trim();
  int sp = v.indexOf(' ');
  long newVer = v.substring(0, sp < 0 ? v.length() : sp).toInt();
  String md5 = sp < 0 ? "" : v.substring(sp + 1); md5.trim();
  long badVer = prefs.getLong("badVer", 0);
  int badCnt = prefs.getInt("badCnt", 0);
  Serial.printf("OTA: running %d, offered %ld (v%ld failed %d times)\n", FW_VERSION, newVer, badVer, badCnt);
  if (newVer <= FW_VERSION || md5.length() != 32) return;
  if (newVer == badVer && badCnt >= MAX_UPDATE_TRIES) return;   // tried and rolled back too often

  WiFiClientSecure c2; HTTPClient h2;
  if (!httpsGet(h2, c2, otaBase() + "batsignal.bin")) return;
  int len = h2.getSize();
  if (len <= 0 || !Update.begin(len)) { Serial.println("OTA: no room"); h2.end(); return; }
  Update.setMD5(md5.c_str());
  flash(P_BREATHE, 120, 0, 255, 1500, 300000);   // purple while updating
  // Our own read loop, not Update.writeStream(): that gives up after a ~1 s pause in the data,
  // which a download over home Wi-Fi often has (both tries failed on 24 Dec). Here only 30 s of
  // silence counts as a failure.
  NetworkClient *in = h2.getStreamPtr();
  static uint8_t buf[2048];
  size_t written = 0; unsigned long lastData = millis(); int lastPct = -10;
  while (written < (size_t)len) {
    int avail = in->available();
    if (avail > 0) {
      int n = in->read(buf, min(avail, (int)sizeof(buf)));
      if (n > 0) {
        if (Update.write(buf, n) != (size_t)n) { Serial.printf("OTA write failed: %s\n", Update.errorString()); break; }
        written += n; lastData = millis();
        int pct = written * 100 / len;
        if (pct >= lastPct + 10) { lastPct = pct; Serial.printf("OTA %d%%\n", pct); }
      }
    } else {
      if (millis() - lastData > 30000) { Serial.println("OTA: no data for 30 s"); break; }
      if (!in->connected() && in->available() <= 0) { Serial.println("OTA: connection closed early"); break; }
      delay(10);
    }
  }
  h2.end();
  if (written != (size_t)len || !Update.end(true)) {
    Serial.printf("OTA failed: %s\n", Update.errorString());
    Update.abort();
    clearFlash();
    return;
  }
  prefs.putLong("tryVer", newVer);
  Serial.printf("restart: OTA installed %ld\n", newVer);
  delay(500);
  ESP.restart();
}

// Work out whether we're a fresh update on probation, or an old version that
// was just rolled back to (in which case: never try that version again).
void checkUpdateState() {
  const esp_partition_t *running = esp_ota_get_running_partition();
  esp_ota_img_states_t st;
  if (esp_ota_get_state_partition(running, &st) == ESP_OK && st == ESP_OTA_IMG_PENDING_VERIFY) {
    pendingVerify = true;
    Serial.println("New firmware on probation.");
  }
  // We're the old version again but an update was installed: it rolled back.
  // Count it; after MAX_UPDATE_TRIES the version is skipped for good. (A
  // rollback can also be bad luck, e.g. the router was down right after the
  // update, so it gets a couple more chances on later days.)
  long tryVer = prefs.getLong("tryVer", 0);
  if (!pendingVerify && tryVer > FW_VERSION) {
    int cnt = prefs.getLong("badVer", 0) == tryVer ? prefs.getInt("badCnt", 0) : 0;
    prefs.putLong("badVer", tryVer);
    prefs.putInt("badCnt", cnt + 1);
    prefs.remove("tryVer");
    Serial.printf("Version %ld rolled back (%d time(s)).\n", tryVer, cnt + 1);
    otaCheckedOnce = true; lastOtaCheck = millis();   // next try tomorrow, not in 2 minutes
  }
}

// ===================== main =====================
// HTTPS with certificate checks (updates) needs more than the default 8 KB loop stack.
// (Placed here, after the types: the Arduino builder puts its prototypes before the first function.)
SET_LOOP_TASK_STACK_SIZE(16 * 1024);

void setup() {
  Serial.begin(115200);
  Serial.setDebugOutput(true);   // with "USB CDC on boot", logs and crash reports come out of the USB port
  delay(300);
  Serial.printf("\n=== Bat Signal v%d starting, reset reason %d ===\n", FW_VERSION, (int)esp_reset_reason());
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  prefs.begin("batsignal", false);
  brightPct = constrain(prefs.getUChar("bright", 100), 5, 100);
  loadPrefs();
  setRGB(0, 0, 0);
  bootMs = millis();
  checkUpdateState();

  // A press that hadn't been delivered before a restart is still owed.
  int pend = prefs.getInt("pend", 0);
  if (pend == 1 || pend == 2) { pendingKind = pend; pressId = prefs.getUInt("pid", esp_random()); pressAt = millis(); }

  xTaskCreatePinnedToCore(uiTask, "ui", 8192, nullptr, 2, nullptr, 0);   // Arduino loop runs on core 1
  startWifi();
  if (WiFi.status() == WL_CONNECTED) showFor(P_BREATHE, 255, 140, 0, 1200, 1200);   // amber hello: connected
  Serial.printf("Bat Signal v%d ready, channel %s\n", FW_VERSION, channel.c_str());
  lastOk = millis();
  setupDone = true;
}

void loop() {
  keepWifi();
  unsigned long t = millis();

  // Remember an undelivered press across restarts.
  static int savedPend = -1;
  int kindNow = pendingKind;
  static uint32_t savedPid = 0;
  uint32_t pidNow = pressId;
  if (kindNow != savedPend || (kindNow && pidNow != savedPid)) {
    if (kindNow) { prefs.putInt("pend", kindNow); prefs.putUInt("pid", pidNow); } else { prefs.remove("pend"); prefs.remove("pid"); }
    savedPend = kindNow; savedPid = pidNow;
  }

  if (sendNow || lastPoll == 0 || t - lastPoll >= (kindNow ? 4000UL : POLL_MS)) {
    sendNow = false;
    lastPoll = t ? t : 1;
    poll();
  }
  if (wrongLink) setLook({ P_BLINK, 255, 0, 160, 1000 });                  // magenta blink: wrong board link
  else if (!online && !pendingKind && millis() - lastOk > OFFLINE_SHOW_MS) setLook({ P_BLINK, 40, 0, 0, 4000 });   // slow dim red: can't reach home base

  if (pendingVerify && t - bootMs > VERIFY_MS) {
    Serial.println("New firmware never reached the relay. Rolling back.");
    esp_ota_mark_app_invalid_rollback_and_reboot();
    ESP.restart();   // only reached if the rollback call failed; a restart on probation rolls back too
  }
  if (otaNow || (!otaCheckedOnce && t - bootMs > OTA_FIRST_MS) || (otaCheckedOnce && t - lastOtaCheck > OTA_EVERY_MS)) {
    otaNow = false; otaCheckedOnce = true; lastOtaCheck = t;
    checkForUpdate();
  }
  // Stuck offline for a long time: a fresh start usually fixes it. Not while a
  // new update is on probation (that path has its own 5-minute rollback).
  // millis() again, not t: a poll above may have set lastOk after t was read, and
  // t - lastOk would then wrap around to ~49 days and restart the box (the v1-v4 bug).
  // Check-ins failing for 2 minutes while Wi-Fi still says "connected" (seen 24 Dec: stuck 4+ min):
  // drop the connection and dial again, every 2 minutes, before the restart below.
  static unsigned long lastRedial = 0;
  if (WiFi.status() == WL_CONNECTED && millis() - lastOk > 120000UL && millis() - lastRedial > 120000UL) {
    lastRedial = millis();
    Serial.println("check-ins failing, re-dialling Wi-Fi");
    WiFi.disconnect();
    if (wifiSsid.length()) WiFi.begin(wifiSsid.c_str(), wifiPass.c_str()); else WiFi.begin();
  }
  if (!pendingVerify && millis() - lastOk > OFFLINE_REBOOT_MS) { Serial.println("restart: offline too long"); delay(200); ESP.restart(); }

  delay(20);
}
