const puppeteer = require("puppeteer");
const path = require("path");

(async () => {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1200 });
  await page.goto("http://localhost:3005/features", { waitUntil: "networkidle0" });
  await page.waitForSelector("#features-grid h3");
  await new Promise((r) => setTimeout(r, 600));

  // Expand to 6 cards
  await page.click('button[aria-label="Show more features"]');
  await new Promise((r) => setTimeout(r, 400));

  const el = await page.$("#features-grid");
  const savePath = "C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\8e18feb1-aa06-4836-99ad-43ed61e28922\\06-features-grid-section-full.png";
  await el.screenshot({ path: savePath });
  console.log("Captured section screenshot to", savePath);
  await browser.close();
})();
