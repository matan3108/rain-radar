# rain-radar

Hebrew rain radar for a family with kids. One page (`index.html`) serves the phone (GitHub Pages) and the
Windows program (`desktop/main.js`, Electron). README.md has the file map and the release steps.

- Before changing what a screen says or does, read [docs/PRODUCT.md](docs/PRODUCT.md); how it looks,
  [docs/DESIGN.md](docs/DESIGN.md); network, permissions, workflows or updates, [docs/SECURITY.md](docs/SECURITY.md).
- A push to `main` is live on phones at once. Work on a branch and open a pull request.
- Before saying a change works, use the `verify` skill, and add a check to `tests/verify.mjs` for every bug fixed.
- Before a pull request, run `/code-review medium` on the diff and fix what it finds.
- When `index.html` changes, raise `CACHE` in `sw.js`. Raise `version` in `package.json` only for a desktop release.
- Releasing the desktop program is the owner's call. Never run the release workflow without being asked.
- The owner is not a developer: report in Hebrew, in plain words.
