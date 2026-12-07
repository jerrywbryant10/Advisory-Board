// Render the PWA PNG icons from public/icons/icon.svg (LAT mark on navy) with Playwright's Chromium.
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");

(async () => {

const svg = readFileSync("public/icons/icon.svg", "utf8");
// Maskable / apple-touch: full-bleed navy, mark shrunk into the safe zone.
const bleed = svg
  .replace('rx="112"', 'rx="0"')
  .replace("translate(96 92) scale(3.2)", "translate(128 124) scale(2.56)");

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(src, size, path, transparent = true) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${src}`);
  await page.screenshot({ path, omitBackground: transparent });
}
await render(svg, 192, "public/icons/icon-192.png");
await render(svg, 512, "public/icons/icon-512.png");
await render(bleed, 512, "public/icons/maskable-512.png", false);
await render(bleed, 180, "public/icons/apple-touch-icon.png", false);
await browser.close();
console.log("icons written");
})();
