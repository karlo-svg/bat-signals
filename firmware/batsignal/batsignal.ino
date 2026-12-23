/*
  Bat Signal: one button, one light, one very summonable Karlo.

  Same firmware for both gifts (JuiceTracker and Puzzle Summons). The board
  doesn't know which gift it is: its relay link carries a device key, and the
  relay decides what a press means and what the light should show.

  Button (the on-board BOOT button, GPIO0):
    short press          send a request ("juice please" / "puzzle time")
    long press (1.2 s+)  send the variant ("make it a double" / "puzzle emergency")
    hold 12 s            forget Wi-Fi and settings, reopen the setup hotspot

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
  "16M Flash (3MB APP/9.9MB FATFS)", PSRAM "OPI PSRAM". Upload over the UART port.
*/

#include <WiFi.h>
#include <WiFiManager.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Preferences.h>
#include <Update.h>
#include <esp_ota_ops.h>
#include "certs.h"

// ---------------- settings ----------------
#define FW_VERSION 1                       // bump for every release
#define GH_REPO "karlo-svg/bat-signals"    // the only place updates come from
const int  BUTTON_PIN = 0;                 // BOOT button
const unsigned long LONG_PRESS_MS  = 1200;
const unsigned long RESET_HOLD_MS  = 12000;
const unsigned long POLL_MS        = 15UL * 1000;
const unsigned long OTA_EVERY_MS   = 24UL * 60 * 60 * 1000;
const unsigned long OTA_FIRST_MS   = 2UL * 60 * 1000;
const unsigned long VERIFY_MS      = 5UL * 60 * 1000;   // new firmware must reach the relay by then
const unsigned long OFFLINE_REBOOT_MS = 15UL * 60 * 1000;
// -------------------------------------------

Preferences prefs;
String relayUrl;           // full link incl. ?d=<device key>
int    ledPin = 48;
bool   swapRG = false;
String channel = "stable"; // "test" on the spare board

// ---- light state ----
enum Pattern { P_OFF, P_SOLID, P_BREATHE, P_PULSE, P_BLINK, P_RAINBOW, P_SPARKLE };
struct Look { Pattern p; uint8_t r, g, b; uint16_t period; };
Look look = { P_OFF, 0, 0, 0, 3000 };
Look serverLook = look;
unsigned long overlayUntil = 0;   // short local animations (press feedback etc.)
Look overlay;

// ---- bookkeeping ----
bool online = false;
unsigned long lastPoll = 0, lastOk = 0, lastOtaCheck = 0, bootMs = 0;
bool otaCheckedOnce = false, otaNow = false;
bool pendingVerify = false;
String pendingPress = "";          // press waiting to be delivered (retry if offline)

// The core asks this at boot when a fresh update is waiting for approval.
// Returning true means "we'll decide later" (after the relay answers).
extern "C" bool verifyRollbackLater() { return true; }

// ===================== LED =====================
void setRGB(uint8_t r, uint8_t g, uint8_t b) {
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

void render() {
  const Look &L = (millis() < overlayUntil) ? overlay : look;
  unsigned long t = millis();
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
      if (t > next) { lv = random(10, 100) / 100.0f; next = t + random(40, 160); }
      k = lv; } break;
  }
  setRGB(L.r * k, L.g * k, L.b * k);
}

void flash(Pattern p, uint8_t r, uint8_t g, uint8_t b, uint16_t period, unsigned long ms) {
  overlay = { p, r, g, b, period };
  overlayUntil = millis() + ms;
}

// Blocking little show, used only where nothing else needs to run.
void showFor(Pattern p, uint8_t r, uint8_t g, uint8_t b, uint16_t period, unsigned long ms) {
  flash(p, r, g, b, period, ms);
  while (millis() < overlayUntil) { render(); delay(15); }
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
void factoryReset() {
  setRGB(0, 0, 255);
  prefs.clear();
  WiFiManager wm;
  wm.resetSettings();
  delay(1000);
  ESP.restart();
}

void loadPrefs() {
  relayUrl = prefs.getString("url", "");
#ifdef RGB_BUILTIN
  ledPin = prefs.getInt("led", RGB_BUILTIN);
#else
  ledPin = prefs.getInt("led", 48);
#endif
  swapRG = prefs.getBool("swap", false);
  channel = prefs.getString("chan", "stable");
}

void startWifi() {
  WiFiManager wm;
  char ledBuf[6]; snprintf(ledBuf, sizeof ledBuf, "%d", ledPin);
  WiFiManagerParameter pUrl("url", "Bat Signal link (from the control page, ends in ?d=...)", relayUrl.c_str(), 300);
  WiFiManagerParameter pLed("led", "LED pin (48, or 38 on some clones)", ledBuf, 4);
  WiFiManagerParameter pSwap("swap", "Swap red/green? (yes/no)", swapRG ? "yes" : "no", 4);
  WiFiManagerParameter pChan("chan", "Update channel (stable, or test on the spare board)", channel.c_str(), 8);
  wm.addParameter(&pUrl); wm.addParameter(&pLed); wm.addParameter(&pSwap); wm.addParameter(&pChan);
  wm.setTitle("Bat Signal");
  wm.setAPCallback([](WiFiManager *) { setRGB(0, 0, 60); });   // dim blue = setup mode
  wm.setConnectTimeout(30);
  wm.setConfigPortalTimeout(600);   // power cut + router slow to boot: give up, reboot, try again

  bool needPortal = !relayUrl.startsWith("https://");
  bool ok = needPortal ? wm.startConfigPortal("BatSignal-Setup") : wm.autoConnect("BatSignal-Setup");

  String u = pUrl.getValue(); u.trim();
  if (u.length()) { relayUrl = u; prefs.putString("url", u); }
  int lp = String(pLed.getValue()).toInt();
  if (lp > 0 && lp < 49) { ledPin = lp; prefs.putInt("led", lp); }
  String sw = pSwap.getValue(); sw.toLowerCase();
  swapRG = sw.startsWith("y"); prefs.putBool("swap", swapRG);
  String ch = pChan.getValue(); ch.trim(); ch.toLowerCase();
  if (ch == "test" || ch == "stable") { channel = ch; prefs.putString("chan", ch); }

  if (!ok || WiFi.status() != WL_CONNECTED || !relayUrl.startsWith("https://")) {
    delay(500);
    ESP.restart();
  }
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);
}

// ===================== relay =====================
String withParams(const String &extra) {
  String u = relayUrl;
  u += (u.indexOf('?') >= 0) ? "&" : "?";
  u += "fw=" + String(FW_VERSION) + "&rssi=" + String(WiFi.RSSI());
  if (extra.length()) u += "&" + extra;
  return u;
}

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
  bool good = false;
  int start = 0;
  while (start < (int)body.length()) {
    int end = body.indexOf('\n', start); if (end < 0) end = body.length();
    String line = body.substring(start, end); line.trim(); start = end + 1;
    if (line.startsWith("v1 ")) {
      char pat[12] = {0}; int r = 0, g = 0, b = 0, per = 3000;
      if (sscanf(line.c_str() + 3, "%11s %d %d %d %d", pat, &r, &g, &b, &per) >= 4) {
        serverLook = { parsePattern(pat), (uint8_t)constrain(r, 0, 255), (uint8_t)constrain(g, 0, 255),
                       (uint8_t)constrain(b, 0, 255), (uint16_t)constrain(per, 200, 60000) };
        good = true;
      }
    } else if (line == "update") {
      otaNow = true;
    } else if (line.startsWith("ERR")) {
      Serial.println(line);
    }
  }
  return good;
}

void markHealthy() {
  online = true;
  lastOk = millis();
  look = serverLook;
  if (pendingVerify) {
    esp_ota_mark_app_valid_cancel_rollback();
    pendingVerify = false;
    prefs.remove("tryVer");
    Serial.println("New firmware confirmed healthy.");
    showFor(P_RAINBOW, 0, 0, 0, 1500, 1500);   // little celebration after an update
  }
}

void poll() {
  if (pendingPress.length()) {
    if (relayCall("press=" + pendingPress)) {
      pendingPress = "";
      markHealthy();
      flash(P_BLINK, look.r ? look.r : 255, look.g ? look.g : 255, look.b ? look.b : 255, 300, 1500);
    } else {
      online = false;
      flash(P_BLINK, 255, 0, 0, 250, 1500);   // red blinks: couldn't send, will keep trying
    }
    return;
  }
  if (relayCall("")) markHealthy();
  else online = false;
}

// ===================== button =====================
unsigned long pressStart = 0;
bool wasDown = false, longCue = false;

void handleButton() {
  bool down = digitalRead(BUTTON_PIN) == LOW;
  unsigned long t = millis();
  if (down && !wasDown) { pressStart = t; longCue = false; }
  if (down) {
    unsigned long held = t - pressStart;
    if (held > RESET_HOLD_MS) factoryReset();
    if (held > LONG_PRESS_MS && !longCue) {   // "you've got a double": quick double flash
      longCue = true;
      flash(P_BLINK, 255, 255, 255, 220, 440);
    }
    if (held > 5000) flash(P_BLINK, 0, 0, 255, 400, 200);   // keep holding = getting into reset territory
  }
  if (!down && wasDown) {
    unsigned long held = t - pressStart;
    if (held >= 40 && held < RESET_HOLD_MS) {
      pendingPress = held >= LONG_PRESS_MS ? "long" : "short";
      flash(P_SPARKLE, 255, 220, 160, 0, 60000);   // "sending..." until the relay answers
      lastPoll = 0;                                 // send right away
    }
  }
  wasDown = down;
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
  Serial.printf("OTA: running %d, offered %ld (skipping %ld)\n", FW_VERSION, newVer, badVer);
  if (newVer <= FW_VERSION || newVer == badVer || md5.length() != 32) return;

  WiFiClientSecure c2; HTTPClient h2;
  if (!httpsGet(h2, c2, otaBase() + "batsignal.bin")) return;
  int len = h2.getSize();
  if (len <= 0 || !Update.begin(len)) { Serial.println("OTA: no room"); h2.end(); return; }
  Update.setMD5(md5.c_str());
  setRGB(120, 0, 255);   // purple while updating
  size_t written = Update.writeStream(*h2.getStreamPtr());
  h2.end();
  if (written != (size_t)len || !Update.end(true)) {
    Serial.printf("OTA failed: %s\n", Update.errorString());
    Update.abort();
    return;
  }
  prefs.putLong("tryVer", newVer);
  Serial.printf("OTA: installed %ld, restarting\n", newVer);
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
  long tryVer = prefs.getLong("tryVer", 0);
  if (!pendingVerify && tryVer > FW_VERSION) {
    prefs.putLong("badVer", tryVer);
    prefs.remove("tryVer");
    Serial.printf("Version %ld failed and was rolled back; it will be skipped.\n", tryVer);
  }
}

// ===================== main =====================
void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  prefs.begin("batsignal", false);
  loadPrefs();
  setRGB(0, 0, 0);
  bootMs = millis();
  checkUpdateState();

  startWifi();
  showFor(P_BREATHE, 255, 140, 0, 1200, 1200);   // amber hello: connected
  Serial.printf("Bat Signal v%d ready, channel %s\n", FW_VERSION, channel.c_str());
  lastOk = millis();
}

void loop() {
  handleButton();
  unsigned long t = millis();

  if (lastPoll == 0 || t - lastPoll >= (pendingPress.length() ? 4000UL : POLL_MS)) {
    lastPoll = t ? t : 1;
    poll();
  }
  if (!online && pendingPress.length() == 0) look = { P_BLINK, 40, 0, 0, 4000 };   // slow dim red: can't reach home base

  if (pendingVerify && t - bootMs > VERIFY_MS) {
    Serial.println("New firmware never reached the relay. Rolling back.");
    esp_ota_mark_app_invalid_rollback_and_reboot();
  }
  if (otaNow || (!otaCheckedOnce && t - bootMs > OTA_FIRST_MS) || (otaCheckedOnce && t - lastOtaCheck > OTA_EVERY_MS)) {
    otaNow = false; otaCheckedOnce = true; lastOtaCheck = t;
    checkForUpdate();
  }
  if (t - lastOk > OFFLINE_REBOOT_MS) ESP.restart();   // stuck offline: a fresh start usually fixes it

  render();
  delay(15);
}
