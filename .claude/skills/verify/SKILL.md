---
name: verify
description: Check that the rain radar really works, in a real browser, on every screen. Use after any change to index.html, sw.js, desktop/ or tests/, and before saying a change is done.
---

1. `npm ci --ignore-scripts` if `node_modules/` is missing (skips the large Electron download).
2. `npm run verify`. It opens every screen with fixed weather and radar data, so it needs no internet. Exit 0 = pass.
   If no browser is found, run `npx playwright install chromium` (not in a Claude cloud session, which has one).
3. **Look at** `tests/screenshots/*.png` for the screens you touched, light and dark. The checks do not see everything: the
   map buttons covering the top bar passed them and was caught by eye.
4. For a new behavior or a fixed bug, add a check, and confirm it fails without the change.
5. `npm run verify -- --live` uses the real services. Use it when the data addresses or parsing change, if the network allows them.

Not covered: installing on a phone, the service worker, and the Windows window and updates. Say so when a change touches them.
