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

const outputDir = 'C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\3a283b70-f343-4c47-8b22-95ac20993864';

async function runQA() {
  console.log('Starting Puppeteer QA for Refined Hero Section...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  const baseUrl = 'http://localhost:3000/';
  const results = {};

  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(baseUrl, { waitUntil: 'networkidle2', timeout: 60000 });

    // Wait for Hero section h1
    await page.waitForSelector('h1', { timeout: 30000 });

    // Scroll to top of page
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 600)));

    // Check document overflow
    const overflowCheck = await page.evaluate(() => {
      const scrollWidth = document.documentElement.scrollWidth;
      const clientWidth = document.documentElement.clientWidth;
      const innerWidth = window.innerWidth;
      return {
        scrollWidth,
        clientWidth,
        innerWidth,
        hasOverflow: scrollWidth > innerWidth
      };
    });

    // Check hero elements
    const heroInfo = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const ctas = Array.from(document.querySelectorAll('a[href="/pricing"], a[href*="youtu"], a[href="/book-demo"]')).map(a => a.textContent.trim());
      const trustPoints = Array.from(document.querySelectorAll('section:first-of-type div')).filter(d => d.textContent.includes('Plant data stays secure'));
      
      return {
        h1Text: h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : null,
        ctaCount: ctas.length,
        ctas
      };
    });

    const imgPath = path.join(outputDir, `hero_${vp.label}.png`);
    await page.screenshot({ path: imgPath, fullPage: false });

    results[vp.label] = {
      viewport: `${vp.width}x${vp.height}`,
      overflow: overflowCheck,
      heroInfo,
      status: !overflowCheck.hasOverflow ? 'PASS' : 'FAIL',
      imgPath
    };

    console.log(`[${vp.label}] Overflow: ${overflowCheck.hasOverflow} (${overflowCheck.scrollWidth}px / ${overflowCheck.innerWidth}px) -> ${!overflowCheck.hasOverflow ? 'PASS' : 'FAIL'}`);
  }

  await browser.close();
  console.log('\n--- QA SUMMARY RESULTS ---');
  console.log(JSON.stringify(results, null, 2));
}

runQA().catch(err => {
  console.error('Puppeteer QA Error:', err);
  process.exit(1);
});
