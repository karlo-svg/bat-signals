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
| | pulsing green (5 min) | juice is ready |
| Puzzle | solid amber (1 min) | press received |
| | breathing blue (until 5 min after the press, then off) | today's puzzle is waiting |
| | red/blue siren, 3 s | pressed again while today's case is still unsolved |
| | green brightens, blinks, fades out over 30 s, then off | solved today (v10+) |
| | one quick rainbow, then off | a week done: reward ready (v10+) |
| Both | slow dim red blink | can't reach the internet |
| | magenta blink | the relay doesn't recognise this box: wrong board link pasted |
| | dim blue | setup hotspot is open |
| | purple | installing an update |

The colours live in `LOOKS`, `juiceLook_` and `puzzleLook_` in `relay/Code.gs`; changing them needs no firmware update.

### The button

- **Short press**: request (juice / summons).
- **Long press (1.2 s, white double flash)**: counts the same as a short press.
- **Hold 12 s, then let go** (light turns solid blue at 12 s): forget the Wi-Fi only and reopen the setup hotspot. The box keeps its link, so at a new home only the Wi-Fi needs entering.
- **Hold 30 s** (light blinks red from 22 s), only in the first 5 minutes after plugging in: forget everything, link included.

## Setup

Follow [docs/SETUP.md](docs/SETUP.md): the relay, loading the boards, the handover at the recipient's home, and the optional test copy.

## Updating the firmware (no visit needed)

1. Change the code and **raise `FW_VERSION`** in `batsignal.ino`.
2. Test on the spare board: in GitHub, **Actions → firmware → Run workflow** (with *publish to test* ticked). Then power-cycle the spare board; it checks 2 minutes after boot. (The *Firmware* buttons on the control page also work: each board only ever looks at its own channel, so asking the real boxes to check is harmless.)
3. Happy with it? On GitHub, **Releases → Draft a new release**, create a tag such as `v2`, and publish. The workflow builds it and attaches the files; both gift boxes install it within a day. (Mark it as the latest release, not a pre-release.)

Safety nets: the download only comes from this repo's GitHub releases, over HTTPS with certificate checks and an MD5 check. A new version must reach the relay within 5 minutes of starting, or the board rolls back to the previous version. A crash at boot also triggers the rollback. A version that rolls back 3 times (once a day at most) is skipped for good.

## Enclosure (no soldering)

LeMotech ABS box, inside 75 × 45 × 20 mm.

1. Stick the board flat on thin 3M foam tape with the USB-C end against a short wall. Notch that wall for the cable. Use the USB-C port marked **USB** (on some boards the COM port doesn't power it).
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
