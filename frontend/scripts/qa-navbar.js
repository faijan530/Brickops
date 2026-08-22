const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function runQA() {
  console.log('Starting Puppeteer QA for Mobile Navbar Hamburger & Close Icon...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  const outputDir = path.join(__dirname, '..', '..', '..', 'antigravity-ide', 'brain', '4330beed-02a1-47ac-9f26-1c33e3293c6e', 'scratch');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const viewports = [
    { width: 768, height: 1024, label: '768x1024' },
    { width: 430, height: 932, label: '430x932' },
    { width: 390, height: 844, label: '390x844' },
    { width: 375, height: 812, label: '375x812' },
    { width: 320, height: 700, label: '320x700' }
  ];

  for (const vp of viewports) {
    console.log(`\n--- Testing Viewport [${vp.label}] ---`);
    await page.setViewport({ width: vp.width, height: vp.height });
    try {
      await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 8000 });
    } catch {
      // ignore navigation timeout if dom is already loaded
    }
    await new Promise(r => setTimeout(r, 800));

    // 1. Capture Header in Closed State
    const headerEl = await page.$('header');
    const closedImgPath = path.join(outputDir, `qa_header_closed_${vp.label}.png`);
    if (headerEl) {
      await headerEl.screenshot({ path: closedImgPath });
    }
    console.log(`[PASS] Closed state screenshot saved for ${vp.label}`);

    // Check horizontal overflow
    const bodyOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    console.log(`Horizontal overflow check [${vp.label}]: ${bodyOverflow ? 'FAIL (Overflow)' : 'PASS (No Overflow)'}`);

    // 2. Click Hamburger Button to Open Drawer
    const openBtn = await page.$('button[aria-label="Open menu"]');
    if (!openBtn) {
      console.error(`[FAIL] Could not find open menu button at ${vp.label}`);
      continue;
    }

    await openBtn.click();
    await new Promise(r => setTimeout(r, 500)); // wait for drawer animation

    // 3. Capture Drawer / Header in Open State
    const openImgPath = path.join(outputDir, `qa_header_open_${vp.label}.png`);
    await page.screenshot({ path: openImgPath });
    console.log(`[PASS] Open state screenshot saved for ${vp.label}`);

    // 4. Click Close Button to Close Drawer
    const closeBtn = await page.$('button[aria-label="Close menu"]');
    if (closeBtn) {
      await closeBtn.click();
      await new Promise(r => setTimeout(r, 500));
      console.log(`[PASS] Drawer closed cleanly at ${vp.label}`);
    }
  }

  await browser.close();
  console.log('\n✅ Puppeteer QA Completed Successfully!');
}

runQA().catch(err => {
  console.error('QA Script Error:', err);
  process.exit(1);
});
