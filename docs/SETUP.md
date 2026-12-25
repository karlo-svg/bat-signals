# Setting up the bat signals, step by step

About 30 minutes the first time. You need: a Google account, Chrome on a computer, both boards and a USB-C cable.

## Part 1. The relay (Google Apps Script, once)

1. Open **[script.google.com/create](https://script.google.com/create)**. A new project opens with a file called `Code.gs`. Click *Untitled project* at the top and name it **Bat Signals**.
2. Turn on the settings file: click the ⚙️ **Project Settings** cog on the left, tick **Show "appsscript.json" manifest file in editor**, then go back to the **< > Editor**.
3. Add the files. For each row below: open the link, click the **Copy raw file** button (two overlapping squares, top right of the file), then in the editor create the file and paste over everything in it.
   - To add a script file: **+** next to *Files* → **Script**, type the name *without* `.gs`.
   - To add an HTML file: **+** → **HTML**, type the name *without* `.html`.
   - Names must match exactly, capitals included.

   | File in the editor | Kind | Copy from |
   |---|---|---|
   | appsscript.json | (already there) | [appsscript.json](https://github.com/karlo-svg/bat-signals/blob/main/relay/appsscript.json) |
   | Code | Script (already there) | [Code.gs](https://github.com/karlo-svg/bat-signals/blob/main/relay/Code.gs) |
   | RulesJuice | Script | [RulesJuice.gs](https://github.com/karlo-svg/bat-signals/blob/main/relay/RulesJuice.gs) |
   | RulesPuzzle | Script | [RulesPuzzle.gs](https://github.com/karlo-svg/bat-signals/blob/main/relay/RulesPuzzle.gs) |
   | Shared | HTML | [Shared.html](https://github.com/karlo-svg/bat-signals/blob/main/relay/Shared.html) |
   | Admin | HTML | [Admin.html](https://github.com/karlo-svg/bat-signals/blob/main/relay/Admin.html) |
   | Standin | HTML | [Standin.html](https://github.com/karlo-svg/bat-signals/blob/main/relay/Standin.html) |
   | Page_juice | HTML | [Page_juice.html](https://github.com/karlo-svg/bat-signals/blob/main/relay/Page_juice.html) (big file: GitHub may say it can't show it; use **Copy raw file** or **Raw** anyway) |
   | Page_puzzle | HTML | [Page_puzzle.html](https://github.com/karlo-svg/bat-signals/blob/main/relay/Page_puzzle.html) (big file, same) |

4. Press **Ctrl+S** (Cmd+S on a Mac) to save all.
5. In the function menu at the top (next to *Debug*), choose **setup** and click **Run**. Google asks for permission: **Review permissions** → pick your account → **Advanced** → **Go to Bat Signals (unsafe)** → **Allow**. (It's "unsafe" only because you wrote it yourself and Google hasn't reviewed it.)
6. **Deploy → New deployment**. Click the ⚙️ next to *Select type* → **Web app**. Set *Execute as* **Me** and *Who has access* **Anyone**. Click **Deploy** and copy the **Web app URL** (it ends in **/exec**). "Anyone" is what lets the recipients and the boxes reach it without signing in. On a Google Workspace account, if *Anyone* isn't offered, your Workspace admin settings are blocking public web apps.
7. Choose **showLinks** in the function menu, click **Run**, and open the **Execution log** at the bottom. Open the **control page** link (it may end in /dev at this point; that's fine for you, signed in).
8. On the control page, tab **⚙️ Setup**: paste the **/exec Web app URL** from step 6 into **Web app address**. This is what makes every link and email public; until it's saved, a red warning shows at the top. Then type the names and the three email addresses (each one sits under its gift: 🍊 JuiceTracker or 🧩 Pun-nett Square). **Until handover, use your own addresses for both recipients**, so nobody gets test emails before the gift. Check the time zone is right (e.g. America/Los_Angeles). Tap **Save**, then tap each **Test email** button and check the inboxes (look in spam the first time). If Google refuses an email, the page says so and lists it under **Email problems**. The links in the 🔗 Links card now end in /exec: bookmark the control page link from there on your phone.
9. Open each person's page link once on your phone to check it loads.

10. **Game pages on GitHub Pages (recommended).** Google's own page hosting breaks with "Sorry, unable to open the file" in a browser signed into more than one Google account. To avoid it, the two game pages are also published at **https://karlo-svg.github.io/bat-signals/** and fetch everything from the relay. Turn it on once: on GitHub, repo **Settings → Pages → Source: GitHub Actions**. Then on the control page, tab ⚙️ Setup, put `https://karlo-svg.github.io/bat-signals/` in **Game pages address** and Save. Every page link and email now opens there; the boxes and your control page stay on Google. Leave the box blank to go back to Google-served pages.

**If you change the code later:** paste the changed file, save, then **Deploy → Manage deployments → ✏️ (edit) → Version: New version → Deploy**. That keeps every link the same. (A *New deployment* would make new links.)

## Part 2. The boards (once per board, at your place)

You load each board and give it its link once. At the recipient's home, only their Wi-Fi gets entered.

1. Download the firmware: open the [newest firmware build](https://github.com/karlo-svg/bat-signals/actions/workflows/firmware.yml), click the top green run, scroll to **Artifacts**, download the **batsignal-v…** file and unzip it. You need `batsignal-first-flash.bin`.
2. Plug the board into the computer with the USB-C port labelled **USB**. (The **COM** port may not power the board.) Only power one not-yet-set-up box at a time: both open a hotspot with the same name.
3. Put the board in loading mode: **hold BOOT, tap RST, then let go of BOOT.** Boards straight from the factory need this every time; it's harmless otherwise.
4. In Chrome, open **[ESP Tool](https://espressif.github.io/esptool-js/)**. Click **Connect** and pick the port that appeared. Under *Program*, set **Flash Address** to `0x0`, choose `batsignal-first-flash.bin`, and click **Program**. Wait for *Leaving...* (about a minute), then tap **RST**.
   - Loading `batsignal-first-flash.bin` wipes the box's saved link and Wi-Fi. That's fine on a new board.
5. The light glows dim blue: the setup hotspot is open. (No light at all? The hotspot still opens: in the form below, set LED pin to 38.)
6. Join the Wi-Fi **BatSignal-Setup** (password `batsignal`) from a phone or laptop. The setup page opens (or browse to 192.168.4.1) → **Configure WiFi**. If your phone is sharing its hotspot, use the laptop for this.
7. Paste **that box's board link** from the control page (Setup tab → 🔗 Links, under 🍊 JuiceTracker or 🧩 Pun-nett Square), pick a Wi-Fi to test on (2.4 GHz networks only) and its password. Save. The link is kept as soon as you tap Save. Still dim blue a minute later means the Wi-Fi name or password was wrong: join BatSignal-Setup again and redo it.
8. The light goes amber, then off: it's online. On the control page that gift should say **box online**. Press the button once to check that the right email arrives.
9. Do the other board the same way with **its** board link. Pasting the wrong link swaps the gifts, so check that each box shows as online on the right tab.

### Before you leave for the handover

On the control page, Setup tab: swap in that person's real email address and Save. Then **Start a gift over** for that gift (type START OVER), so your test runs disappear. (Starting over also resets the fridge to everything in stock.)

### At the recipient's home (Wi-Fi only)

1. **Turn your phone's hotspot off.** Otherwise a box that knows it may join it, look fine, and go offline when you leave.
2. Plug the box into a USB charger (don't press the button while plugging in). **Always hold the button 12 seconds, until the light turns solid blue, then let go.** It forgets your Wi-Fi but keeps its link.
3. The light glows dim blue. On your phone, join **BatSignal-Setup** (password `batsignal`) → **Configure WiFi**.
4. Pick **their** Wi-Fi (2.4 GHz) and type its password. The link is already filled in: leave it alone and tap **Save**.
5. Amber, then off: done. Check the control page shows the box online.
6. With them: open their page link on their phone and add it to the Home Screen. Press the button together, find the email (check spam, and mark it "not spam"), and open it.

If the wrong link was pasted, the same 12-second hold reopens the form, where you can paste the right link. Letting go between 5 and 12 seconds cancels: nothing is sent.

**If something goes wrong later:** a slow dim red blink means the box can't reach the internet (it keeps retrying and redials the Wi-Fi and restarts itself after 5 minutes offline). New Wi-Fi password at their place? Do the 12-second hold and steps 3-5 again. The **Press the button (test)** button on your control page works as a remote press on the real gift.

## Part 3. Try it

- **Juice box:** press the button → the light sparkles amber and the juice inbox gets "The juice bar is open". Play for a glass → you get "Juice request" with **Juice in progress** / **Missing ingredients** buttons. Light: solid amber → breathing amber → green when delivered.
- **Puzzle box:** press → amber light, and the puzzle inbox gets "Your first case is ready". Day 1 is a guided warm-up, then the real case. Light: breathing blue for 5 minutes, a red/blue siren on a repeat press while the case is unsolved, a 30-second green fade when solved, one quick rainbow when a week is done (firmware v10+).
- A long press counts the same as a short one. Letting go between 5 and 12 seconds cancels. A 12-second hold (solid blue, then let go) forgets only the Wi-Fi. A 30-second hold forgets everything, but only in the first 5 minutes after plugging in, so nothing leaning on the button can wipe it later.
- A box that's dark and unresponsive right after plugging in: make sure nothing is pressing the button, then unplug and plug in again.

## Part 4. Your test copy (optional, about 5 minutes)

A second, separate copy for trying things without touching the real gifts. It has its own links, its own saved progress and its own email settings, so nothing you do there reaches the real recipients' pages, boxes or inboxes. Every page in it has a yellow **🧪 TEST COPY** strip, and every email subject starts with **[TEST]**.

1. Finish Part 1 first, so the live project has run `setup` at least once. In the copy, run **makeTestCopy**, not `setup`.
2. In the live project, click ⓘ **Overview** on the left, then the **Make a copy** icon (two pages) at the top right. The copy opens in a new tab; rename it **Bat Signals TEST**.
3. In the **copy**, choose **makeTestCopy** in the function menu and click **Run** (approve permissions again). It wipes anything carried over from the live project and gives the copy new links. It refuses to run in the live project.
4. In the copy: **Deploy → New deployment → Web app**, Execute as **Me**, access **Anyone**, Deploy.
5. Run **showLinks** in the copy and open its control page (it says 🧪 TEST COPY at the top).
6. In the copy's ⚙️ Setup, paste **the copy's own** /exec Web app URL from step 4 (not the live one), and put your own addresses in all three email boxes. Save, then bookmark the copy's control page from its 🔗 Links card.

What the test copy's control page adds:
- **Go to tomorrow** / **Back to real today**: jump the pretend calendar a day at a time (midnight roll-over, the puzzle week, the juice streak).
- The **Press the button (test)** buttons on each tab act like a box press, so no board is needed. The spare board can also use a test-copy board link.

**Trying a change before it goes live:** paste the changed file into the TEST copy, save, then **Deploy → Manage deployments → ✏️ → New version**. Try it there. When it's right, paste the same file into the live project and make a new version there too.

## Before you hand them over

On the control page, Setup tab: replace the test addresses with the real ones, Save, then **Start a gift over** (type START OVER) for each gift so your test runs disappear.
