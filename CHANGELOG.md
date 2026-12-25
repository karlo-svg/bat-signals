# Firmware changelog

The number is `FW_VERSION` in `firmware/batsignal/batsignal.ino`. Only versions marked *released* were published for boxes to download; the rest were loaded over USB or built only for testing.

## v10 (released)
- One-off light shows for the puzzle box: a green fade when a case is solved, a quick rainbow when a week is done, and a red/blue siren for a repeat press while the case is unsolved.

## v9 (released)
- Version number only, to prove a real over-the-air update from v8. It worked.

## v8
- Updates use their own download loop, which waits through pauses of up to 30 seconds. Both v7 update attempts had failed mid-download.

## v7 (released)
- Redials the Wi-Fi after failed check-ins and restarts after 5 minutes offline (was 15).
- Brightness from the control page applies to every light the box shows.

## v6
- Fixes from a code review: safer timers, full wipe only in the first 5 minutes after plugging in, old unsent presses dropped, offline light only after a minute.

## v5
- Fixed a restart loop caused by a timer wrapping around right after a successful check-in.

## v4
- Diagnostic build: logs and crash reports over USB, and a reason printed before every restart.

## v3
- A restart no longer makes the box act like a new one: it keeps its own copy of the Wi-Fi details.

## v2
- Holding the button 12 seconds forgets only the Wi-Fi and keeps the box's link. Holding 30 seconds wipes everything.

## v1
- First version: Wi-Fi setup page, button, status light, check-ins with the relay, and self-update from GitHub releases.
