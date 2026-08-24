const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");
const http = require("http");

const viewports = [
  { name: "desktop-1440", width: 1440, height: 1000 },
  { name: "desktop-1280", width: 1280, height: 900 },
  { name: "tablet-1024", width: 1024, height: 900 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-375", width: 375, height: 812 },
  { name: "mobile-320", width: 320, height: 700 }
];

async function getWorkingUrl() {
  for (const port of [3001, 3000, 3002]) {
    const isWorking = await new Promise((resolve) => {
      const req = http.get(`http://localhost:${port}/about`, (res) => {
        resolve(res.statusCode === 200);
      });
      req.on("error", () => resolve(false));
      req.end();
    });
    if (isWorking) return `http://localhost:${port}/about`;
  }
  return "http://localhost:3001/about";
}

async function runQA() {
  const baseUrl = await getWorkingUrl();
  console.log(`Connecting Puppeteer to: ${baseUrl}`);

  const outputDir = path.join(__dirname, "../qa-screenshots-about-cta");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const artifactDir = "C:/Users/rn555/.gemini/antigravity-ide/brain/b9f7d1f5-154c-48dc-98dd-e1ed84cc837c/qa-screenshots";
  if (!fs.existsSync(artifactDir)) {
    fs.mkdirSync(artifactDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  const page = await browser.newPage();

  console.log("Starting Puppeteer QA for 'About Us CTA' section...");
  let allOverflowPassed = true;

  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(baseUrl, { waitUntil: "networkidle0" });

    // Wait for the About CTA section to be present
    await page.waitForSelector("#about-cta");

    // Scroll to the About CTA section so it is centered in the viewport
    await page.evaluate(() => {
      const el = document.getElementById("about-cta");
      if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
    });
    await new Promise((r) => setTimeout(r, 600));

    const noOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth <= window.innerWidth;
    });

    console.log(`[Viewport ${vp.name} (${vp.width}x${vp.height})]: Scroll width valid? ${noOverflow}`);

    if (!noOverflow) {
      allOverflowPassed = false;
    }

    const screenshotPath = path.join(outputDir, `about-cta-${vp.name}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    // Copy to artifact directory for embedding in walkthrough
    const artifactScreenshotPath = path.join(artifactDir, `about-cta-${vp.name}.png`);
    fs.copyFileSync(screenshotPath, artifactScreenshotPath);
  }

  await browser.close();

  if (allOverflowPassed) {
    console.log("SUCCESS: All viewport scrollWidth overflow checks passed!");
  } else {
    console.error("FAILURE: Some viewports had horizontal overflow!");
    process.exit(1);
  }
}

runQA().catch((err) => {
  console.error(err);
  process.exit(1);
});
