// Screenshot the prototype page with headless Chromium (SwiftShader GL).
// Usage: node scripts/shot.mjs [url]   (http://proto.local/prototype/?ui=0 needs no server)
//        node scripts/shot.mjs [url] [out] [width] [height] [waitMs] [scrollToY]
// The prototype is a tall page (one screen per pose): pass scrollToY to see the
// field after a real scroll, or put ?y=1800 in the url to start there.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// No server needed: a url on http://proto.local/ is answered from prototype/
// (and public/favicon.svg) by request interception. Nothing else is readable.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".map": "application/json" };
async function serveLocal(page) {
  await page.route("http://proto.local/**", async (route) => {
    const u = new URL(route.request().url());
    let rel = decodeURIComponent(u.pathname);
    if (rel === "/" || rel === "/prototype/") rel = "/prototype/index.html";
    const file = path.resolve(ROOT, "." + rel);
    const ok = file.startsWith(path.join(ROOT, "prototype") + path.sep) || file === path.join(ROOT, "public", "favicon.svg");
    if (!ok) return route.fulfill({ status: 404, body: "not served" });
    try {
      await route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: await readFile(file) });
    } catch {
      await route.fulfill({ status: 404, body: "missing" });
    }
  });
}

const [
  url = "http://127.0.0.1:4173/prototype/?ui=0",
  out = "shot.png",
  w = "1440",
  h = "900",
  wait = "2500",
  scrollTo = "",
] = process.argv.slice(2);

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({
  viewport: { width: +w, height: +h },
  deviceScaleFactor: 1,
});
await serveLocal(page);
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: "networkidle" });
await page.mouse.move(+w * 0.62, +h * 0.55);
await page.waitForTimeout(+wait);
if (scrollTo) {
  // a real, animated scroll: the flow and the pose springs get exercised
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), +scrollTo);
  await page.waitForTimeout(2600);
}
await page.screenshot({ path: out });
const fps = await page.textContent("#fps").catch(() => "n/a");
console.log(JSON.stringify({ out, fps, errors }));
await browser.close();
