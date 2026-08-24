const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const viewports = [
  { width: 1440, height: 1000, label: '1440x1000' },
  { width: 1280, height: 900, label: '1280x900' },
  { width: 1024, height: 900, label: '1024x900' },
  { width: 768, height: 1024, label: '768x1024' },
  { width: 430, height: 932, label: '430x932' },
  { width: 390, height: 844, label: '390x844' },
  { width: 375, height: 812, label: '375x812' },
  { width: 320, height: 700, label: '320x700' },
];

const outputDir = 'C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\3d8e5fec-863b-42a8-a558-a16d5470cc79';

async function runQA() {
  console.log('Starting Puppeteer QA for Pricing Page - Before You Choose Section...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  
  // Try port 3000 first, or fallback
  const baseUrl = 'http://localhost:3000/pricing';
  
  const results = {};

  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });

    // Wait for section to render
    await page.waitForSelector('h2');

    // Scroll to "Before you choose" section
    await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('h2'));
      const target = headings.find(h => h.textContent.includes('Commercially simple'));
      if (target) {
        target.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 500)));

    // Check overflow
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    const imgPath = path.join(outputDir, `qa_before_you_choose_${vp.label}.png`);
    await page.screenshot({ path: imgPath, fullPage: false });

    results[vp.label] = {
      viewport: `${vp.width}x${vp.height}`,
      hasOverflow,
      status: !hasOverflow ? 'PASS' : 'FAIL',
      imgPath
    };

    console.log(`[${vp.label}] Overflow: ${hasOverflow} -> ${!hasOverflow ? 'PASS' : 'FAIL'}`);
  }

  await browser.close();
  console.log('\n--- QA SUMMARY RESULTS ---');
  console.log(JSON.stringify(results, null, 2));
}

runQA().catch(err => {
  console.error('Puppeteer QA Error:', err);
  process.exit(1);
});
