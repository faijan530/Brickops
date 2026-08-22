const puppeteer = require('puppeteer');
const path = require('path');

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

const outputDir = 'C:\\Users\\rn555\\.gemini\\antigravity-ide\\brain\\38802528-c77d-43f8-ae92-e5cb600bc1fa';

async function runQA() {
  console.log('Starting Puppeteer QA for PricingDecisionCTA and HomepageClosingCTA sections...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  
  const pricingUrl = 'http://localhost:3000/pricing';
  const homeUrl = 'http://localhost:3000';
  
  const pricingResults = {};
  const homepageResults = {};

  // 1. QA Pricing Decision CTA Section
  console.log('\n--- QA 1: Pricing Page Decision CTA ---');
  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(pricingUrl, { waitUntil: 'networkidle2' });

    await page.waitForSelector('h2');

    // Scroll to "Need help deciding?" section
    await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('h2'));
      const target = headings.find(h => h.textContent.includes('Show us how your plant works'));
      if (target) {
        target.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 500)));

    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const imgPath = path.join(outputDir, `qa_pricing_decision_cta_${vp.label}.png`);
    await page.screenshot({ path: imgPath, fullPage: false });

    pricingResults[vp.label] = { viewport: `${vp.width}x${vp.height}`, hasOverflow, status: !hasOverflow ? 'PASS' : 'FAIL', imgPath };
    console.log(`Pricing [${vp.label}] Overflow: ${hasOverflow} -> ${!hasOverflow ? 'PASS' : 'FAIL'}`);
  }

  // 2. QA Homepage Closing CTA Section
  console.log('\n--- QA 2: Homepage Closing CTA ("Start your factory workspace") ---');
  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(homeUrl, { waitUntil: 'networkidle2' });

    await page.waitForSelector('h2');

    // Scroll to "Start your factory workspace" section
    await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('h2'));
      const target = headings.find(h => h.textContent.includes('Start with your real factory records'));
      if (target) {
        target.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 500)));

    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const imgPath = path.join(outputDir, `qa_homepage_closing_cta_${vp.label}.png`);
    await page.screenshot({ path: imgPath, fullPage: false });

    homepageResults[vp.label] = { viewport: `${vp.width}x${vp.height}`, hasOverflow, status: !hasOverflow ? 'PASS' : 'FAIL', imgPath };
    console.log(`Homepage Closing [${vp.label}] Overflow: ${hasOverflow} -> ${!hasOverflow ? 'PASS' : 'FAIL'}`);
  }

  await browser.close();

  console.log('\n--- PRICING DECISION CTA SUMMARY ---');
  console.log(JSON.stringify(pricingResults, null, 2));

  console.log('\n--- HOMEPAGE CLOSING CTA SUMMARY ---');
  console.log(JSON.stringify(homepageResults, null, 2));
}

runQA().catch(err => {
  console.error('Puppeteer QA Error:', err);
  process.exit(1);
});
