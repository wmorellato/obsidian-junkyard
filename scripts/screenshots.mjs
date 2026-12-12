// Captures documentation screenshots from the preview harness (preview/main.ts) with Playwright.
// Run with `npm run screenshots`: it rebuilds the preview, serves it, and writes PNGs to
// docs/assets/screenshots/. The date is pinned so the images only change when the UI does.
import { execSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const TODAY = "2026-12-14"; // a Monday, so Lanes and Timeline show a full working week
const OUT = "docs/assets/screenshots";
const DIST = path.resolve("preview/dist");

/** name → preview view; `modal: true` crops to the dialog instead of the whole page. */
const SHOTS = [
  { name: "lanes", view: "lanes", size: { width: 1680, height: 820 } },
  { name: "timeline", view: "timeline", size: { width: 1280, height: 640 } },
  { name: "junkyard", view: "junkyard" },
  { name: "reports", view: "reports" },
  { name: "task-form", view: "task", modal: true },
  { name: "pull", view: "pull", modal: true },
  { name: "move", view: "move", modal: true },
  { name: "color", view: "color", modal: true },
];
const THEMES = (process.env.THEMES ?? "light").split(",");
const only = process.argv.slice(2); // optional: shot names to capture

execSync("node preview/build.mjs", { stdio: "inherit" });
fs.mkdirSync(OUT, { recursive: true });

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const file = path.join(DIST, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.error(`  page error: ${e.message}`));
  for (const shot of SHOTS.filter((s) => !only.length || only.includes(s.name))) {
    await page.setViewportSize(shot.size ?? { width: 1280, height: 800 });
    for (const theme of THEMES) {
      await page.goto(`${base}?view=${shot.view}&theme=${theme}&today=${TODAY}`);
      await page.waitForSelector(shot.modal ? ".modal" : ".jy-view > *");
      await page.waitForTimeout(1500); // let the force graph and transitions settle
      const file = path.join(OUT, THEMES.length > 1 ? `${shot.name}-${theme}.png` : `${shot.name}.png`);
      await (shot.modal ? page.locator(".modal") : page).screenshot({ path: file, animations: "disabled" });
      console.log(`  ${file}`);
    }
  }
} finally {
  await browser.close();
  server.close();
}
