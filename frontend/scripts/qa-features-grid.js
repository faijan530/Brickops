const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

const artifactDir = "C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\8e18feb1-aa06-4836-99ad-43ed61e28922";

async function getWorkingUrl() {
  return "http://localhost:3000/features";
}

async function runQA() {
  const baseUrl = await getWorkingUrl();
  console.log(`Connecting Puppeteer to: ${baseUrl}`);

  const outputDir = path.join(__dirname, "../qa-screenshots-features-grid");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  const page = await browser.newPage();

  console.log("\n--- Testing Desktop 1440px Expand/Collapse Interaction ---");
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(baseUrl, { waitUntil: "networkidle0" });
  await page.waitForSelector("#features-grid h3");

  // Allow hydration to settle
  await new Promise((r) => setTimeout(r, 1000));

  // Scroll to features-grid
  await page.evaluate(() => {
    const el = document.getElementById("features-grid");
    if (el) el.scrollIntoView({ behavior: "instant" });
  });
  await new Promise((r) => setTimeout(r, 400));

  // Helper to count visible cards
  async function getGridInfo() {
    return await page.evaluate(() => {
      const grid = document.getElementById("features-grid");
      if (!grid) return { count: 0, showMore: false, showLess: false, titles: [] };
      const links = grid.querySelectorAll("a[href*='/features/']");
      const buttons = grid.querySelectorAll("button");
      let showMore = false;
      let showLess = false;
      buttons.forEach((b) => {
        const text = b.textContent || "";
        if (text.includes("Show More")) showMore = true;
        if (text.includes("Show Less")) showLess = true;
      });
      const titles = Array.from(links).map((l) => l.querySelector("h3")?.textContent || "");
      return { count: links.length, showMore, showLess, titles };
    });
  }

  // 1. Initial State
  let info = await getGridInfo();
  console.log(`Initial State: ${info.count} cards visible. Show More: ${info.showMore}, Show Less: ${info.showLess}`);
  console.log(`Titles: ${info.titles.join(", ")}`);
  if (info.count !== 3 || !info.showMore || info.showLess) {
    throw new Error(`Initial state failed! Expected 3 cards, Show More=true, Show Less=false. Got: ${JSON.stringify(info)}`);
  }

  const initialShot = path.join(outputDir, "01-features-grid-initial-3.png");
  await page.screenshot({ path: initialShot });
  fs.copyFileSync(initialShot, path.join(artifactDir, "01-features-grid-initial-3.png"));

  // 2. Click Show More (Step 1)
  console.log("\nClicking Show More (1st click)...");
  await page.click('button[aria-label="Show more features"]');
  await new Promise((r) => setTimeout(r, 500));

  info = await getGridInfo();
  console.log(`Step 1 Expanded: ${info.count} cards visible. Show More: ${info.showMore}, Show Less: ${info.showLess}`);
  console.log(`Titles: ${info.titles.join(", ")}`);
  if (info.count !== 6 || !info.showMore || !info.showLess) {
    throw new Error(`Step 1 failed! Expected 6 cards, Show More=true, Show Less=true. Got: ${JSON.stringify(info)}`);
  }

  const step1Shot = path.join(outputDir, "02-features-grid-step1-6.png");
  await page.screenshot({ path: step1Shot });
  fs.copyFileSync(step1Shot, path.join(artifactDir, "02-features-grid-step1-6.png"));

  // 3. Click Show More (Step 2 - fully expanded)
  console.log("\nClicking Show More (2nd click)...");
  await page.click('button[aria-label="Show more features"]');
  await new Promise((r) => setTimeout(r, 500));

  info = await getGridInfo();
  console.log(`Step 2 (Full): ${info.count} cards visible. Show More: ${info.showMore}, Show Less: ${info.showLess}`);
  console.log(`Titles: ${info.titles.join(", ")}`);
  if (info.count !== 7 || info.showMore || !info.showLess) {
    throw new Error(`Step 2 failed! Expected 7 cards, Show More=false, Show Less=true. Got: ${JSON.stringify(info)}`);
  }

  const step2Shot = path.join(outputDir, "03-features-grid-step2-full-7.png");
  await page.screenshot({ path: step2Shot });
  fs.copyFileSync(step2Shot, path.join(artifactDir, "03-features-grid-step2-full-7.png"));

  // 4. Click Show Less (Step back to 6)
  console.log("\nClicking Show Less (1st click)...");
  await page.click('button[aria-label="Show less features"]');
  await new Promise((r) => setTimeout(r, 500));

  info = await getGridInfo();
  console.log(`Collapsed to 6: ${info.count} cards visible. Show More: ${info.showMore}, Show Less: ${info.showLess}`);
  if (info.count !== 6 || !info.showMore || !info.showLess) {
    throw new Error(`Collapse step 1 failed! Expected 6 cards, Show More=true, Show Less=true. Got: ${JSON.stringify(info)}`);
  }

  // 5. Click Show Less (Step back to 3)
  console.log("\nClicking Show Less (2nd click)...");
  await page.click('button[aria-label="Show less features"]');
  await new Promise((r) => setTimeout(r, 500));

  info = await getGridInfo();
  console.log(`Collapsed to 3: ${info.count} cards visible. Show More: ${info.showMore}, Show Less: ${info.showLess}`);
  if (info.count !== 3 || !info.showMore || info.showLess) {
    throw new Error(`Collapse step 2 failed! Expected 3 cards, Show More=true, Show Less=false. Got: ${JSON.stringify(info)}`);
  }

  const finalCollapsedShot = path.join(outputDir, "04-features-grid-collapsed-3.png");
  await page.screenshot({ path: finalCollapsedShot });
  fs.copyFileSync(finalCollapsedShot, path.join(artifactDir, "04-features-grid-collapsed-3.png"));

  // Viewports QA
  const viewports = [
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "mobile-390", width: 390, height: 844 }
  ];

  for (const vp of viewports) {
    console.log(`\nTesting Viewport: ${vp.name} (${vp.width}x${vp.height})...`);
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(baseUrl, { waitUntil: "networkidle0" });
    await page.waitForSelector("#features-grid h3");
    await new Promise((r) => setTimeout(r, 800));

    // Scroll and expand to 6
    await page.evaluate(() => {
      const el = document.getElementById("features-grid");
      if (el) el.scrollIntoView({ behavior: "instant" });
    });
    await page.click('button[aria-label="Show more features"]');
    await new Promise((r) => setTimeout(r, 500));

    const noOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth <= window.innerWidth;
    });
    console.log(`[Viewport ${vp.name}]: No horizontal overflow? ${noOverflow}`);
    if (!noOverflow) throw new Error(`Horizontal overflow detected in ${vp.name}!`);

    const vpShot = path.join(outputDir, `05-features-grid-${vp.name}.png`);
    await page.screenshot({ path: vpShot });
    fs.copyFileSync(vpShot, path.join(artifactDir, `05-features-grid-${vp.name}.png`));
  }

  await browser.close();
  console.log("\n🎉 ALL QA CHECKS AND SCREENSHOTS COMPLETED SUCCESSFULLY!");
}

runQA().catch((err) => {
  console.error("QA FAILED:", err);
  process.exit(1);
});
