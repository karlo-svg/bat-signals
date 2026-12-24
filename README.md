# Bat Signals 🦇

*Two one-button gifts: press it, and Karlo is summoned.*

A small white box sits at a friend's home with one button and one status light. Pressing it starts something on a web page made just for them, and the light follows along. There are two:

- **JuiceTracker** 🍊: a press opens the juice bar. They play a fruit-slicing game to fill a glass, and the full glass is the order. Karlo gets an email with one-tap answers ("Juice in progress", "Missing ingredients"); missing groceries go back to the drinker with shopping links. Every juice lands in a signed ledger ($13 saved each).
- **The Pun-nett Square** 🧩: a press unlocks one fresh word puzzle a day and emails the link. A week of solved days (one missed day forgiven) earns a real-world reward, and Karlo is told when it's redeemed.

| | |
|---|---|
| **Name** | Bat Signals (JuiceTracker + The Pun-nett Square) |
| **Link** | This repo |
| **Problem** | "Text me when you want juice" is easy to forget and less fun. A physical button and a live tracker turn a small favour into a running joke and a gift. |
| **For** | Two friends, as Christmas 2026 gifts. The pattern works for any "press to request, watch it progress" loop. |
| **What it does** | Button press → Apps Script relay → the right email to the right person → a web page that runs the game. The relay keeps one shared record per gift, runs the pages' own rules, rolls the day over at midnight, and drives the box's light. Boards update their own firmware from this repo's releases, with automatic rollback. |
| **Built with** | ESP32-S3 (Arduino, WiFiManager, HTTPS OTA with rollback), Google Apps Script (HtmlService, Properties, Cache, MailApp), plain HTML/CSS/JS portals, GitHub Actions for firmware builds. |
| **Status** | Prototype, December 2026. Relay v2 tested end to end in a local preview (button → email → page → light, midnight roll-over, a full puzzle week). Game pages are being finished; a stand-in page serves until they're added. Firmware compiles in CI (esp32 core 4.0.0). |
| **Shareable publicly** | Yes. No names, emails, links or keys are in the repo: they live in the Apps Script project's properties and are set from the control page. MIT licensed. |

## How it works

```
 [BOOT button] ──press──► Apps Script web app ──email──► Karlo's phone
  ESP32-S3 box ◄─colour──  (state + portals)   ◄─taps─── Karlo's control page
                              │
                              └──► friend's portal (live tracker, games, coupons)

 Once a day: box ──HTTPS──► github.com/karlo-svg/bat-signals/releases/latest  (new firmware?)
```

- One firmware for both boxes. The link pasted during setup carries a device key, and the relay decides what a press means and what the light shows. New light patterns or seasonal modes can usually be done from the relay or the control page's **Light override** without touching the firmware.
- The board polls every 15 s. A press is sent immediately; if it fails the light blinks red and it keeps retrying every few seconds, even across a restart. Each press carries an id so the relay can ignore a retried duplicate.
- The button and light run in their own task, so presses are caught even while the board is mid-request.

### The light

| Box | Light | Meaning |
|---|---|---|
| Juice | amber sparkle | button pressed: go play for a juice |
| | solid amber | order received, waiting on the juicer |
| | breathing amber | being made |
| | breathing blue / solid blue | waiting on groceries / groceries bought |
| | pulsing green (20 min) | juice is ready |
| Puzzle | solid amber (1 min) | press received |
| | breathing blue | today's puzzle is waiting |
| | breathing green | solved today |
| | rainbow | a week done: reward ready |
| Both | slow dim red blink | can't reach the internet |
| | magenta blink | the relay doesn't recognise this box: wrong board link pasted |
| | dim blue | setup hotspot is open |
| | purple | installing an update |

The colours live in `LOOKS`, `juiceLook_` and `puzzleLook_` in `relay/Code.gs`; changing them needs no firmware update.

### The button

- **Short press**: request (juice / summons).
- **Long press (1.2 s, you'll see a white double flash)**: the variant: *make it a double* / *puzzle emergency*. Pressing again while a request is open upgrades it.
- **Hold 12 s, then let go** (light turns solid blue at 12 s): forget the Wi-Fi only and reopen the setup hotspot. The box keeps its link, so at a new home only the Wi-Fi needs entering.
- **Hold 30 s** (light blinks red from 22 s): forget everything, link included.

## Setup

### 1. Relay (once, about 10 minutes)

1. At [script.google.com](https://script.google.com), create a project called *Bat Signals*.
2. Add every file from `relay/`: the script files `Code`, `RulesJuice` and `RulesPuzzle` (paste each `.gs`), and the HTML files `Shared`, `Standin` and `Admin` (named exactly that). When the game pages are ready they are added as HTML files `Page_juice` and `Page_puzzle`; until then the stand-in page is served. In Project Settings, tick *Show "appsscript.json"* and paste in `relay/appsscript.json`.
3. Select `setup` and press **Run**. Approve the permissions (send email as you).
4. **Deploy → New deployment → Web app**, Execute as **Me**, Who has access **Anyone**. Copy the URL.
5. Run `showLinks` and open the **control page** link on your phone. Bookmark it.
6. In **⚙️ Setup**, enter the names and the three email addresses (yours and each recipient's), then use the *Test email* buttons. Names and addresses live only in the script's private settings, never in this repo.
7. Before handing the gifts over, **Start a gift over** clears your test runs.

Later code changes: **Deploy → Manage deployments → edit → Version: New version**, so the URL stays the same. If either game page's rules change, run `node tools/build-rules.mjs <juicer folder> <pun-nett-square folder>` and paste the two regenerated `Rules*.gs` files.

### 2. Boards (once per board, over USB)

The first upload must be over USB; every later update comes over the internet.

**Option A, Arduino IDE.** Install *esp32 by Espressif* (version 4.0.0, the one CI builds with) and the *WiFiManager* library by tzapu. Pick **ESP32S3 Dev Module**, then **Flash Size 16MB**, **Partition Scheme "16M Flash (3MB APP/9.9MB FATFS)"**, **PSRAM "OPI PSRAM"**. Open `firmware/batsignal/batsignal.ino` and upload through the **UART/COM** USB-C port.

> The partition scheme matters: it's set by the first USB upload, and every future over-the-air update has to fit it.

**Option B, no Arduino.** Download `batsignal-first-flash.bin` from the latest release (or from the *batsignal-v1* artifact of the newest **Actions → firmware** run) and write it at address `0x0` with [ESP Web Flasher](https://espressif.github.io/esptool-js/) in Chrome.

### 3. Wi-Fi at the recipient's home

1. Plug the box in. The light glows dim blue.
2. On your phone, join the **BatSignal-Setup** Wi-Fi (password `batsignal`), and the setup page opens (or browse to 192.168.4.1).
3. Pick their home Wi-Fi and enter its password, then paste that box's **board link** from the control page. Leave the LED pin at 48 (try 38 if the light stays dark) and the update channel at `stable`.
4. An amber glow means it's connected. Press the button and check your email.
5. **Check it's the right box:** on the control page, the right gift should say *board online*, and the email subject should name the right person. Pasting the other box's link is the one setup mistake that would swap the two gifts.

The hotspot only opens on a box that hasn't been set up yet (or after a 12-second hold, which keeps its link). If the home router is down, a set-up box quietly keeps retrying instead of opening a hotspot.

The spare board: give it either board link (presses will act like that gift, which is handy for testing) and set its update channel to `test`.

## Updating the firmware (no visit needed)

1. Change the code and **raise `FW_VERSION`** in `batsignal.ino`.
2. Test on the spare board: in GitHub, **Actions → firmware → Run workflow** (with *publish to test* ticked). Then power-cycle the spare board; it checks 2 minutes after boot. (The *Firmware* buttons on the control page also work: each board only ever looks at its own channel, so asking the real boxes to check is harmless.)
3. Happy with it? On GitHub, **Releases → Draft a new release**, create a tag such as `v2`, and publish. The workflow builds it and attaches the files; both gift boxes install it within a day. (Mark it as the latest release, not a pre-release.)

Safety nets: the download only comes from this repo's GitHub releases, over HTTPS with certificate checks and an MD5 check. A new version must reach the relay within 5 minutes of starting, or the board rolls back to the previous version. A crash at boot also triggers the rollback. A version that rolls back 3 times (once a day at most) is skipped for good.

## Enclosure (no soldering)

LeMotech ABS box, inside 75 × 45 × 20 mm.

1. Stick the board flat on thin 3M foam tape with the USB-C end against a short wall. Notch that wall for the cable. Use the port that powers it (the one marked UART/COM on most boards).
2. Drill an 8–10 mm hole in the lid over **BOOT** (centred, so presses don't land on RST). A pencil eraser or a cut-down bottle cap makes a nice plunger.
3. Drill a 3–5 mm hole over the RGB LED and fill it from inside with clear hot glue for a frosted status window.
4. Label the lid: **PRESS FOR JUICE** / **SUMMON THE PUZZLER**.
5. Power from a name-brand USB-C wall charger. It draws about 0.5 W.

## Try it without hardware

```
node tools/preview-server.js
```

This runs the relay locally with fake Google services (emails print to the console) and prints every link. Press a box with curl: `curl "http://localhost:8787/exec?d=<key>&press=short"`. Move the calendar with `curl localhost:8787/__clock?days=1`, and see every email with `/__emails`.

## Known limits

- Board → relay traffic uses `setInsecure()` (no certificate check), like Review Firefly; the relay only ever returns a colour. Firmware downloads *are* certificate-checked, against the roots in `certs.h`.
- Apps Script pages show Google's small "created by a Google Apps Script user" banner.
- Email alerts only. Text messages need a paid SMS service with US carrier registration.
- Gmail allows about 100 emails a day from a personal account. Repeat button presses are throttled so a stuck or excited finger can't flood anyone's inbox.

## Credits

Built by Karlo with Claude (Anthropic) as a coding partner. Device pattern adapted from [Review Firefly](https://github.com/phageco/review-firefly). MIT licensed.
