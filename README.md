# Bat Signals 🦇

![Bat Signals: the juice game and the word puzzle, each on a phone](docs/images/hero.png)

[![firmware](https://github.com/karlo-svg/bat-signals/actions/workflows/firmware.yml/badge.svg)](https://github.com/karlo-svg/bat-signals/actions/workflows/firmware.yml)
[![release](https://img.shields.io/github/v/release/karlo-svg/bat-signals?label=firmware)](https://github.com/karlo-svg/bat-signals/releases/latest)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Two Christmas gifts, each a small Wi-Fi box with one button and one light. Pressing the button wakes a web game made for the person who owns the box, and the light follows what happens next.

- **JuiceTracker** 🍊 A press opens the juice bar. They slice fruit to fill a glass, and the full glass is the order. Karlo gets an email with one-tap answers: *Juice in progress* or *Missing ingredients*.
- **The Pun-nett Square** 🧩 A press unlocks one word puzzle a day. A week of solved days, with one miss forgiven, earns a real-world reward.

It was also a practice run at taking an idea all the way to something delivered: ideas, prototypes, play testing, refining, and deploying to connected devices, in five days. Karlo designed, directed and tested it, and loaded the hardware. Claude (Anthropic) wrote the code.

## See it work

| Play for a juice | The order is in | The daily puzzle |
|:---:|:---:|:---:|
| <img src="docs/images/juice-game.gif" width="250" alt="Fruit drops into a crate, matching pieces merge, and ripe ones are sliced into a glass until it is full"> | <img src="docs/images/juice-ordered.png" width="250" alt="Order page with a full glass and three steps: ordered, juicing, delivered"> | <img src="docs/images/puzzle-board.png" width="250" alt="A three by three word grid after a check, with tiles marked right, right row, or neither"> |

Karlo's side of a juice order:

<img src="docs/images/juice-desk.png" width="720" alt="The juice desk, showing an order with its ingredients and buttons for juice in progress and missing ingredients">

These pictures come from the local preview with stand-in names. A script is playing the juice round, and the puzzle is the guided warm-up case.

## Status

As of 25 December 2026:

- **On real hardware:** both boards run firmware v10 or update themselves to it. The first box has been given and played with for real. The second is loaded and tested, ready to hand over.
- **Over-the-air updates work.** The first box went from v8 to v9 over Wi-Fi, with its settings kept.
- **Not seen on hardware yet:** the automatic rollback after a bad update, and the rainbow light for a finished week. Both are written but unproven.
- **Still to do:** the boards go into their cases after Christmas.

## How it works

```mermaid
flowchart LR
  box["Box<br/>ESP32-S3, button, light"]
  relay["Relay<br/>Google Apps Script"]
  pages["Game pages<br/>GitHub Pages"]
  mail["Email"]
  rel["GitHub Releases<br/>built by Actions"]
  box -- "press, then a check every 15 s" --> relay
  relay -- "light colour" --> box
  relay <-- "game state" --> pages
  relay --> mail
  mail -- "one-tap answers" --> relay
  rel -- "new firmware, checked daily" --> box
```

- One firmware for both boxes. The link pasted during setup carries a device key, and the relay decides what a press means and what the light shows. New light patterns or seasonal modes can usually be done from the relay or the control page's **Light override** without touching the firmware.
- The board polls every 15 s. A press is sent immediately; if it fails the light blinks red and it keeps retrying every few seconds, even across a restart. Each press carries an id so the relay can ignore a retried duplicate.
- There is no server to look after. The relay, the page hosting and the firmware builds all run on free tiers.
- The relay runs the same rules file as the game page, so a page can't claim a solve or an order the rules don't allow.
- The button and light run in their own task, so presses are caught even while the board is mid-request.

### Problems worth writing down

| What went wrong | Cause | Fix |
|---|---|---|
| A box restarted every few seconds | A timer was read before a slow request and compared after it, so the subtraction wrapped around and looked like "offline too long" | Read the clock at the moment of comparing (v5), found through logs on the USB port |
| Updates died mid-download | The library's download call gave up when the connection stalled | A download loop that waits through pauses of up to 30 s (v8), proven by the v8 to v9 update |
| Game pages wouldn't open in some browsers | Google's page hosting breaks when several Google accounts are signed in | Pages moved to GitHub Pages; the relay still holds all the data |
| A retried press could count twice | The box can't tell a lost request from a lost reply | Each press carries an id, and the relay ignores one it has seen |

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

## What's in here

| Folder | What it is |
|---|---|
| [`firmware/`](firmware/batsignal) | The box: Wi-Fi setup, button, light, self-update |
| [`relay/`](relay) | The Apps Script web app: state, rules, emails, control page. `Page_*.html` and `Rules*.gs` are built from `games/` |
| [`games/`](games) | Source and tests for [JuiceTracker](games/juicer) and [The Pun-nett Square](games/pun-nett-square), in React. The puzzle source holds every answer |
| [`relay-src/`](relay-src) | Entry points for the rules bundles |
| [`site/`](site) | The small loader that opens the game pages on GitHub Pages |
| [`tools/`](tools) | Local preview of the relay, and the rules builder |
| [`docs/`](docs) | [Setup guide](docs/SETUP.md) and images |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed in each firmware version |

## Setup

Follow [docs/SETUP.md](docs/SETUP.md): the relay, loading the boards, the handover at the recipient's home, and the optional test copy.

## Updating the firmware (no visit needed)

1. Change the code and **raise `FW_VERSION`** in `batsignal.ino`.
2. Test on the spare board: in GitHub, **Actions → firmware → Run workflow** (with *publish to test* ticked). Then power-cycle the spare board; it checks 2 minutes after boot. (The *Firmware* buttons on the control page also work: each board only ever looks at its own channel, so asking the real boxes to check is harmless.)
3. Happy with it? On GitHub, **Releases → Draft a new release**, create a tag such as `v2`, and publish. The workflow builds it and attaches the files; both gift boxes install it within a day. (Mark it as the latest release, not a pre-release.)

Safety nets: the download only comes from this repo's GitHub releases, over HTTPS with certificate checks and an MD5 check. A new version must reach the relay within 5 minutes of starting, or the board is meant to roll back to the previous version, and a crash at boot should do the same. (The rollback has not been seen on real hardware yet.) A version that rolls back 3 times (once a day at most) is skipped for good.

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

## Who did what

Karlo came up with both gifts, designed how they play, directed the build, play-tested it, and loaded, deployed and tested the hardware. Claude (Anthropic) wrote the code. The device pattern is adapted from [Review Firefly](https://github.com/phageco/review-firefly).

MIT licensed. Names, emails, private links and keys are not in this repo: they are set on the control page and stored in the Apps Script project.
