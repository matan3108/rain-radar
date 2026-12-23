# Threat model

**What there is to protect:** the computers that install the Windows program, and trust in the weather shown.
There are no accounts, no personal data, no server and no API keys. The repository is public.

**What matters**

| Risk | Guard |
|---|---|
| A bad release reaches every installed computer, since the program updates itself and is not code-signed | Only the owner starts `desktop-release.yml`. It refuses to replace an existing version. Never add automatic releases |
| A workflow or package change that runs hostile code | `npm ci` with the lock file; `check.yml` is read-only and skips install scripts; packages are pinned |
| Outside data injected into the page | Weather text is written with `textContent`, never `innerHTML` with outside data |
| A web page gets power over the computer | Electron keeps `contextIsolation` and `sandbox` on and `nodeIntegration` off; outside links open in the normal browser, `https` only |
| Secrets in a public repository | There are none. Do not add a service that needs a key in the page |

**What does not matter here:** the town coordinates are public, the weather services see ordinary anonymous
requests, and `localStorage` holds only the last tab and place. No login, encryption or rate limiting is needed.

**Accepted:** Leaflet and the fonts come from public CDNs; Windows shows a warning on install because there is no paid certificate.
