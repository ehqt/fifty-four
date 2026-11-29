// Renders web/public/og.png, the share-card image (1200x630), from the real map.
// Needs the dev server (npm run dev) and Playwright with Chrome:
//   node scripts/og-image.mjs [http://localhost:5173]
// Playwright is not a project dependency; run this where it is installed.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`${base}/?lens=peoples`);
await page.waitForTimeout(4000);
await page.addStyleTag({
  content: `.topbar, .overlay-top, .legend, .timebar, .maplibregl-control-container { display: none !important; }
  .og { position: fixed; left: 56px; bottom: 56px; z-index: 10; font-family: "Space Grotesk", sans-serif; color: #F4F5F2; }
  .og b { display: block; font-size: 64px; letter-spacing: -1px; }
  .og span { font-family: Inter, sans-serif; font-size: 24px; color: #AEB7C2; }`,
});
await page.evaluate(() => {
  const el = document.createElement("div");
  el.className = "og";
  el.innerHTML = "<b>Fifty-Four</b><span>Modern Africa, mapped: 54 nations and the peoples across their borders</span>";
  document.body.appendChild(el);
});
await page.waitForTimeout(500);
await page.screenshot({ path: new URL("../web/public/og.png", import.meta.url).pathname });
await browser.close();
console.log("wrote web/public/og.png");
