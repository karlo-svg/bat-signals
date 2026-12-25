# JuiceTracker

Press the button, slice fruit against a descending press, and whatever ends up in the glass is what gets juiced. Rats and
cockroaches steal fruit, and some of what drops is not wanted at all.

There are two builds from one source. The **live page** talks to the relay. The **mockup** shows both phones side by side, with
emails and days simulated, so the whole loop can be played without a box.

## Run it

    npm install
    npm run dev          # play the mockup locally
    npm test             # checks the rules, builds, then plays the whole loop in a browser with an accessibility check
    npm run build:live   # writes ../../relay/Page_juice.html, the page the gift uses

`npm test` needs Playwright and Chrome. Set `CHROME=/path/to/chrome` if Playwright has no browser of its own.
`node tests/play.mjs phone` runs one screen size (phone, small, pane, desktop).
`node tests/drops.mjs` checks with real touch events that every drag that slices nothing ends in one drop.
`node tests/live.mjs <juice page link> <control page link with p=juice>` plays the live page against a fresh `tools/preview-server.js`.

## Where things are

- `src/orders.js`  the rules: orders, emails, fridge, wishlist, ledger, veto. No screen code. The relay runs this same file.
- `src/house.js`   the house menu, how a glass gets its name, amounts.
- `src/fruit.js`   every ingredient: picture, juice colour, what one pour means.
- `src/press.js`   the fruit game, drawn on a canvas. `src/Game.jsx` wraps it.
- `src/Drinker.jsx`, `src/Maker.jsx`  the two sides. `src/parts.jsx` is what they share.
- `src/live.jsx`, `src/LivePage.jsx`, `src/relay.js`  the live page. Names come from the relay.
- `src/main.jsx`, `src/App.jsx`, `src/store.js`  the mockup only.
