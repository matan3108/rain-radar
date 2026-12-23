// End-to-end check of the app: opens index.html in a real browser with fixed weather and radar data,
// and looks at every screen the way a person would.
//   npm run verify            all checks; screenshots go to tests/screenshots/
//   npm run verify -- --live  same screens with the real weather services (needs open internet)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS = path.join(ROOT, "tests", "screenshots");
const LIVE = process.argv.includes("--live");
const LOAD_BUDGET_MS = 3000; // weather on screen, with instant data: catches the page itself getting slow
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const PLACES = ["להבים", "באר שבע", "נבטים", "הרצליה"];

const failures = [];
function check(name, ok, detail = "") {
  console.log((ok ? "  ok    " : "  FAIL  ") + name + (ok || !detail ? "" : " -> " + detail));
  if (!ok) failures.push(name);
}

/* ---------- Fixed data ---------- */
const HOUR = 3600, DAY = 86400;
const thisHour = () => Math.floor(Date.now() / 1000 / HOUR) * HOUR;
function town({ code = 0, mm = 0, probs = 0, temp = 18.4 }) {
  const t0 = thisHour();
  const time = Array.from({ length: 15 }, (_, i) => t0 + (i - 3) * HOUR);
  const fill = (v) => time.map(() => v);
  const midnight = Math.floor((t0 + 2 * HOUR) / DAY) * DAY - 2 * HOUR;
  const week = (v) => Array(7).fill(v);
  return {
    current: { time: t0, temperature_2m: temp, precipitation: mm, weather_code: code, cloud_cover: 40, wind_speed_10m: 12, is_day: 1 },
    hourly: { time, precipitation_probability: fill(probs), precipitation: fill(mm), weather_code: fill(code), temperature_2m: fill(temp), is_day: fill(1) },
    daily: {
      time: week(0).map((_, i) => midnight + i * DAY), weather_code: week(code), temperature_2m_max: week(21), temperature_2m_min: week(9),
      precipitation_sum: week(mm), precipitation_probability_max: week(probs), wind_speed_10m_max: week(20)
    }
  };
}
// One town per kind of weather, so every answer a child acts on is covered.
const MIXED = [town({}), town({ code: 63, mm: 3, probs: 90 }), town({ code: 95, mm: 4, probs: 95 }), town({ code: 2, probs: 60 })];
const EXPECTED = ["dry", "heavy", "storm", "soon"];
const radar = () => ({
  host: "https://tilecache.rainviewer.com",
  radar: { past: Array.from({ length: 13 }, (_, i) => ({ time: thisHour() - (12 - i) * 600, path: "/v2/radar/" + i })) }
});
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

/* ---------- Browser ---------- */
const server = createServer(async (req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  try {
    if (!file.startsWith(ROOT + path.sep)) throw new Error("outside the project");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch();

async function open({ weather = MIXED, radarOk = true, hash = "", query = "", dark = false, width = 390 } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: "he-IL",
    colorScheme: dark ? "dark" : "light", reducedMotion: "reduce", serviceWorkers: "block"
  });
  const page = await ctx.newPage();
  page.jsErrors = [];
  page.on("pageerror", (e) => page.jsErrors.push(e.message));
  if (!LIVE) {
    // Nothing leaves the machine: a new outside address in the app shows up as a failed check.
    page.unknown = [];
    await page.route((u) => u.origin !== new URL(BASE).origin, async (route) => {
      const u = new URL(route.request().url());
      const cors = { "access-control-allow-origin": "*" };
      if (u.hostname === "api.open-meteo.com") return weather ? route.fulfill({ json: weather, headers: cors }) : route.abort();
      if (u.hostname === "api.rainviewer.com") return radarOk ? route.fulfill({ json: radar(), headers: cors }) : route.abort();
      if (u.hostname === "cdnjs.cloudflare.com") {
        const css = u.pathname.endsWith(".css");
        const body = await readFile(path.join(ROOT, "node_modules/leaflet/dist", css ? "leaflet.css" : "leaflet.js"));
        return route.fulfill({ body, contentType: css ? "text/css" : "text/javascript", headers: cors });
      }
      if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.fulfill({ body: "", contentType: "text/css" });
      if (/(^|\.)(rainviewer|arcgisonline|openstreetmap)\.(com|org)$/.test(u.hostname)) return route.fulfill({ body: PIXEL, contentType: "image/png", headers: cors });
      page.unknown.push(u.hostname);
      return route.abort();
    });
  }
  await page.goto(BASE + query + hash);
  return page;
}
async function finish(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(name + ": nothing is cut off sideways", overflow <= 0, overflow + "px too wide");
  check(name + ": no script errors", page.jsErrors.length === 0, page.jsErrors.join(" | "));
  if (page.unknown) check(name + ": only known services are contacted", page.unknown.length === 0, [...new Set(page.unknown)].join(", "));
  await page.context().close();
}

/* ---------- Checks ---------- */
try {
  await mkdir(SHOTS, { recursive: true });

  for (const dark of [false, true]) {
    const name = dark ? "now-dark" : "now";
    console.log(name);
    const started = Date.now();
    const page = await open({ dark });
    await page.waitForSelector("#towns [data-level]", { timeout: 20000 });
    const took = Date.now() - started;
    const names = await page.locator("#towns .town-name").allTextContents();
    check("all four places, in order", names.join() === PLACES.join(), names.join());
    if (!LIVE) {
      const levels = await page.locator("#towns .town").evaluateAll((els) => els.map((e) => e.dataset.level));
      check("the right answer for dry / heavy rain / storm / rain soon", levels.join() === EXPECTED.join(), levels.join());
      check("weather shows within " + LOAD_BUDGET_MS + " ms", took <= LOAD_BUDGET_MS, took + " ms");
    }
    const tops = await page.locator("#towns .town").first().locator(".pct").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    check("the hour bars stand on one line", tops === 1, tops + " different heights");
    await finish(page, name);
  }

  console.log("map");
  {
    const page = await open({ hash: "#map" });
    await page.waitForSelector("#towns [data-level]", { state: "attached", timeout: 20000 });
    await page.waitForFunction(() => Number(document.querySelector("#slider").max) >= 12);
    check("a pin for every place", (await page.locator(".pin i").count()) === PLACES.length);
    const setSlider = (v) => page.locator("#slider").evaluate((el, x) => { el.value = x === "max" ? el.max : x; el.dispatchEvent(new Event("input")); }, v);
    await setSlider("0");
    check("past pictures are not marked as a forecast", await page.locator("#fcBadge").isHidden());
    await setSlider("max");
    check("future pictures are marked as a forecast", await page.locator("#fcBadge").isVisible());
    await page.click("#playBtn");
    check("the play button starts the film", (await page.locator("#playBtn").textContent()).includes("עצור"));
    const covered = await page.evaluate(() => {
      const zoom = document.querySelector(".leaflet-control-zoom"), bar = document.querySelector(".topbar");
      scrollBy(0, zoom.getBoundingClientRect().top - 10);
      const b = zoom.getBoundingClientRect();
      return bar.contains(document.elementFromPoint(b.left + b.width / 2, b.top + 10));
    });
    check("map buttons slide under the top bar", covered);
    await finish(page, "map");
  }

  console.log("week");
  {
    const page = await open();
    await page.locator(".to-week").nth(1).click();
    check("'week' on a card opens that place", (await page.locator("#weekPlaces [aria-pressed=true]").textContent()) === PLACES[1]);
    check("seven days", (await page.locator(".day").count()) === 7);
    await finish(page, "week");
  }

  console.log("dict");
  {
    const page = await open({ hash: "#dict" });
    await page.locator("#dict summary").first().click();
    check("a word opens its explanation", await page.locator("#dict .def").first().isVisible());
    await finish(page, "dict");
  }

  if (!LIVE) {
    console.log("offline");
    const page = await open({ weather: null, radarOk: false });
    await page.waitForSelector("#towns .notice.err");
    check("a clear message when the weather can't load", true);
    check("the live dot says there is a problem", (await page.locator("#liveText").textContent()).includes("בעיה"));
    await finish(page, "offline");
  }

  console.log("desktop");
  {
    const page = await open({ query: "?app=9.9.9", hash: "#dict", width: 1000 });
    check("the Windows program shows its version", (await page.locator("#appVersion").textContent()).includes("9.9.9"));
    check("and no phone-install tip", await page.locator("#installTip").isHidden());
    await finish(page, "desktop");
  }

  console.log("files");
  const sw = await readFile(path.join(ROOT, "sw.js"), "utf8");
  const missing = [...sw.matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]).filter((f) => !existsSync(path.join(ROOT, f)));
  check("every file saved for offline use exists", missing.length === 0, missing.join(", "));
} finally {
  await browser.close();
  server.close();
}
console.log(failures.length ? "\nFAILED: " + failures.length : "\nAll checks passed");
process.exitCode = failures.length ? 1 : 0;
