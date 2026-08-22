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

const outputDir = 'C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\5b67cb7c-26ec-4ba9-9ea9-ac977e75e097';

async function runQA() {
  console.log('Starting Puppeteer QA for PlantProblemSolution Section (WHY BRICKS PLANTS NEED BRICKOPS)...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  const baseUrl = 'http://localhost:3000/';
  const results = {};

  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });

    // Wait for target section header
    await page.waitForSelector('p');

    // Scroll to "WHY BRICKS PLANTS NEED BRICKOPS" section
    await page.evaluate(() => {
      const paragraphs = Array.from(document.querySelectorAll('p'));
      const target = paragraphs.find(p => p.textContent.includes('WHY BRICKS PLANTS NEED BRICKOPS'));
      if (target) {
        target.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 600)));

    // Check overflow
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    const imgPath = path.join(outputDir, `qa_plant_problem_${vp.label}.png`);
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
