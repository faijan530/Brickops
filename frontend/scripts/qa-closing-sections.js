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
  console.log('Starting Puppeteer QA for HomepageClosingSections (Simple transparent plans & Questions before you start)...');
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

    // Wait for target sections
    await page.waitForSelector('#pricing-preview');
    await page.waitForSelector('#faq-section');

    // Scroll to pricing section cards on mobile/desktop
    await page.evaluate(() => {
      const section = document.getElementById('pricing-preview');
      if (section) {
        section.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 800)));

    const hasPricingOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    const pricingImgPath = path.join(outputDir, `qa_pricing_preview_${vp.label}.png`);
    await page.screenshot({ path: pricingImgPath, fullPage: false });

    // Scroll to FAQ section
    await page.evaluate(() => {
      const section = document.getElementById('faq-section');
      if (section) {
        section.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 600)));

    const hasFaqOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    const faqImgPath = path.join(outputDir, `qa_faq_section_${vp.label}.png`);
    await page.screenshot({ path: faqImgPath, fullPage: false });

    const totalOverflow = hasPricingOverflow || hasFaqOverflow;

    results[vp.label] = {
      viewport: `${vp.width}x${vp.height}`,
      hasOverflow: totalOverflow,
      status: !totalOverflow ? 'PASS' : 'FAIL',
      pricingImgPath,
      faqImgPath
    };

    console.log(`[${vp.label}] Pricing Overflow: ${hasPricingOverflow}, FAQ Overflow: ${hasFaqOverflow} -> ${!totalOverflow ? 'PASS' : 'FAIL'}`);
  }

  await browser.close();
  console.log('\n--- QA SUMMARY RESULTS ---');
  console.log(JSON.stringify(results, null, 2));
}

runQA().catch(err => {
  console.error('Puppeteer QA Error:', err);
  process.exit(1);
});
