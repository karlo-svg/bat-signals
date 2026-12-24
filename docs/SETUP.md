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
8. On the control page, tab **⚙️ Setup**: paste the **/exec Web app URL** from step 6 into **Web app address**. This is what makes every link and email public; until it's saved, a red warning shows at the top. Then type the names and the three email addresses (each one sits under its gift: 🍊 JuiceTracker or 🧩 Pun-nett Square), tap **Save**, then tap each **Test email** button and check the inboxes (look in spam the first time). The links in the 🔗 Links card now end in /exec: bookmark the control page link from there on your phone.
9. Open each person's page link once on your phone to check it loads.

**If you change the code later:** paste the changed file, save, then **Deploy → Manage deployments → ✏️ (edit) → Version: New version → Deploy**. That keeps every link the same. (A *New deployment* would make new links.)

## Part 2. The boards (once per board, over USB)

1. Download the firmware: open the [newest firmware build](https://github.com/karlo-svg/bat-signals/actions/workflows/firmware.yml), click the top green run, scroll to **Artifacts**, download **batsignal-v1** and unzip it. You need `batsignal-first-flash.bin`.
2. Plug the board into the computer with the USB-C port labelled **UART** or **COM**.
3. In Chrome, open **[ESP Tool](https://espressif.github.io/esptool-js/)**. Click **Connect**, pick the port that appeared, then under *Program* set **Flash Address** to `0x0`, choose `batsignal-first-flash.bin`, and click **Program**. Wait for *Leaving...* (about a minute).
   - If it won't connect: hold the **BOOT** button, tap **RST**, let go of BOOT, and try again.
4. Unplug and plug into any USB charger. The light glows dim blue.
5. On your phone, join the Wi-Fi **BatSignal-Setup** (password `batsignal`). The setup page opens (or browse to 192.168.4.1).
6. Pick the home Wi-Fi, type its password, and paste **that box's board link** from the control page (Setup tab → Links, tap to copy). Save.
7. The light goes amber, then off: it's online. On the control page that gift should say **box online**.
8. Do the other board the same way with **its** board link. Pasting the wrong link swaps the gifts, so check the control page shows each box online on the right tab.

## Part 3. Try it

- **Juice box:** press the button → the light sparkles amber and the juice inbox gets "The juice bar is open". Play for a glass → you get "Juice request" with **Juice in progress** / **Missing ingredients** buttons. Light: solid amber → breathing amber → green when delivered.
- **Puzzle box:** press → amber light, and the puzzle inbox gets "Your first case is ready". Day 1 is a guided warm-up, then the real case. Light: breathing blue while waiting, breathing green when solved, rainbow after a week.
- A long press counts the same as a short one. Holding the button 12 seconds wipes the box's Wi-Fi so it can be set up again (the light blinks blue after 5 seconds as a warning).

## Part 4. Your test copy (optional, about 5 minutes)

A second, separate copy for trying things without touching the real gifts. It has its own links, its own saved progress and its own email settings, so nothing you do there reaches the real recipients' pages, boxes or inboxes. Every page in it has a yellow **🧪 TEST COPY** strip, and every email subject starts with **[TEST]**.

1. Finish Part 1 first, so the live project has run `setup` at least once.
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
