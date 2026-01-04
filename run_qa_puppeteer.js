const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));

  try {
    await page.goto('http://localhost:8080', { waitUntil: 'networkidle2', timeout: 10000 });

    // Wait for runSmokeTests to be injected
    await page.waitForFunction(() => typeof window.runSmokeTests === 'function', { timeout: 8000 });

    // Run tests in page context
    const results = await page.evaluate(async () => {
      try {
        const res = await window.runSmokeTests();
        return { ok: true, results: res };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    });

    console.log('QA RESULTS:', JSON.stringify(results, null, 2));
  } catch (e) {
    console.error('ERROR DURING QA RUN:', e);
  } finally {
    await browser.close();
  }
})();