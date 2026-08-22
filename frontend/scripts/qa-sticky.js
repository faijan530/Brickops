const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function checkSticky() {
  console.log('Running Deep Sticky Header Diagnostic...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2000));

  const pageInfo = await page.evaluate(() => {
    const header = document.querySelector('header');
    const htmlStyle = window.getComputedStyle(document.documentElement);
    const bodyStyle = window.getComputedStyle(document.body);

    const ancestors = [];
    let el = header;
    while (el) {
      const s = window.getComputedStyle(el);
      ancestors.push({
        tag: el.tagName,
        id: el.id,
        className: el.className.slice(0, 40),
        position: s.position,
        overflow: s.overflow,
        overflowX: s.overflowX,
        overflowY: s.overflowY,
        height: el.offsetHeight,
        top: el.getBoundingClientRect().top
      });
      el = el.parentElement;
    }

    return {
      htmlOverflow: htmlStyle.overflow,
      htmlOverflowY: htmlStyle.overflowY,
      bodyOverflow: bodyStyle.overflow,
      bodyOverflowY: bodyStyle.overflowY,
      ancestors
    };
  });

  console.log('Deep Diagnostic Info:\n', JSON.stringify(pageInfo, null, 2));

  // Now scroll 400px and re-evaluate
  await page.evaluate(() => window.scrollTo(0, 400));
  await new Promise(r => setTimeout(r, 500));

  const scrolledInfo = await page.evaluate(() => {
    const header = document.querySelector('header');
    const rect = header.getBoundingClientRect();
    const style = window.getComputedStyle(header);
    return {
      scrollY: window.scrollY,
      headerRectTop: rect.top,
      headerPosition: style.position,
      headerTopStyle: style.top
    };
  });

  console.log('Scrolled Info:\n', JSON.stringify(scrolledInfo, null, 2));

  await browser.close();
}

checkSticky().catch(err => {
  console.error(err);
  process.exit(1);
});
