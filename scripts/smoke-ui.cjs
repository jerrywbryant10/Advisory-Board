// Phone-size UI smoke test against scripts/mock-server.mjs: node scripts/smoke-ui.cjs <screenshot-dir>
const { chromium, devices } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = [];
  p.on("console", m => m.type() === "error" && errs.push(m.text())); p.on("pageerror", e => errs.push(String(e)));
  const out = process.argv[2] || "."; if (!require("fs").existsSync(out)) require("fs").mkdirSync(out, { recursive: true });
  await p.goto("http://localhost:8899/"); await p.screenshot({ path: out + "/1-home.png", fullPage: true });
  await p.click("#examples .chip"); await p.click("#buildBtn");
  await p.waitForSelector(".advisor"); await p.screenshot({ path: out + "/2-board.png", fullPage: true });
  await p.click(".advisor .btn"); await p.waitForSelector("#suggestions .chip");
  await p.screenshot({ path: out + "/3-chat-empty.png" });
  await p.click("#suggestions .chip"); await p.waitForSelector(".sources"); await p.click(".sources summary");
  await p.screenshot({ path: out + "/4-chat.png" });
  await p.goto("http://localhost:8899/#/"); await p.waitForTimeout(300);
  const sw = await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r));
  console.log("sw registered:", sw, "errors:", errs); if (!sw || errs.length) process.exitCode = 1;
  await b.close();
})();
