# The Pun-nett Square

**Spoilers:** `src/families.js` holds every answer.

A daily word puzzle. Nine words go into a 3x3 grid. Each row shares a topic and each column shares a
second meaning or a pun. Solve it, meet the parents, find the kid who only *sounds* like they belong, then prove
whose kid it really is.

## Run it

    npm install
    npm run dev      # play locally
    npm test         # checks the puzzles, builds, then plays all cases in a browser with an accessibility check
    npm run build:live   # writes ../../relay/Page_puzzle.html, the page the gift uses

`npm test` needs Playwright and Chrome. Set `CHROME=/path/to/chrome` if Playwright has no browser of its own.

## Where things are

- `src/families.js`  the puzzles. Add or edit cases here; the comment at the top explains each field.
- `src/game.js`      the rules (placing, checking, accusing, the closing verdict). No screen code.
- `src/App.jsx`      the screen.
- `src/loop.js`      the week: one case a day, the forgiven miss, the reward. The relay runs this same file.
- `src/styles.css`   colors, type and layout.
- `tests/`           the puzzle rules check and the browser play-through.

## House rules for new puzzles

1. The impostor must be a true soundalike of a real member of its column (JEANS for GENES).
2. Everyday words only.
3. No word appears in two puzzles, and the impostor never sits in the same square two cases running.
4. The real family is shown as three sibling words, so the player can prove it.
5. Run `npm run check`. It fails if a grid has more than one solution.
