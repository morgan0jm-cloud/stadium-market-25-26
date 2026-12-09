// Browser-based visual regression smoke test for CardVault.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const baseURL = process.env.CARDVAULT_URL || 'https://stadium-market-25-26-web.vercel.app';
const outDir = path.resolve('artifacts');
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const results = [];
  try {
    for (const viewport of [
      { name: 'mobile-390', width: 390, height: 844 },
      { name: 'mobile-360', width: 360, height: 800 },
      { name: 'desktop-1280', width: 1280, height: 900 }
    ]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(viewport.name + ': ' + error.message));
      await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(outDir, viewport.name + '-cards.png'), fullPage: true });
      await page.screenshot({ path: path.join(outDir, viewport.name + '-cards-viewport.png') });
      const initial = await page.evaluate(() => ({
        title: document.title,
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        cards: document.querySelectorAll('#cards .card').length,
        missingImages: [...document.querySelectorAll('#cards img')].filter(img => !img.complete || img.naturalWidth === 0).length
      }));
      results.push({ viewport: viewport.name, view: 'cards', ...initial });
      if (initial.scrollWidth > initial.width + 1) errors.push(viewport.name + ': horizontal overflow on cards');
      if (initial.cards === 0) errors.push(viewport.name + ': no catalog cards rendered');
      for (const view of ['collection', 'pricefinder', 'market', 'radar']) {
        const nav = page.locator('.bottom-nav [data-view="' + view + '"]').first();
        if (await nav.count()) {
          await nav.click();
          await page.waitForTimeout(350);
          const state = await page.evaluate(() => ({
            active: document.querySelector('.view.active')?.id || document.querySelector('[data-view].active')?.dataset.view || '',
            width: document.documentElement.clientWidth,
            scrollWidth: document.documentElement.scrollWidth
          }));
          await page.screenshot({ path: path.join(outDir, viewport.name + '-' + view + '.png'), fullPage: true });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-' + view + '-viewport.png') });
          results.push({ viewport: viewport.name, view, ...state });
          if (state.scrollWidth > state.width + 1) errors.push(viewport.name + ': horizontal overflow in ' + view);
        } else errors.push(viewport.name + ': navigation control missing for ' + view);
      }
      await page.locator('.bottom-nav [data-view="cards"]').first().click();
      const firstCardButton = page.locator('#cards .card button[onclick^="openCard("]').first();
      if (await firstCardButton.count()) {
        await firstCardButton.click();
        await page.waitForTimeout(250);
        const modal = page.locator('#modal.show');
        if (await modal.count()) {
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail.png'), fullPage: true });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail-viewport.png') });
        } else {
          errors.push(viewport.name + ': card detail did not open after clicking Ficha / valorar');
        }
      }
      await context.close();
    }
  } catch (error) { errors.push('fatal: ' + (error.stack || error.message)); }
  finally {
    fs.writeFileSync(path.join(outDir, 'audit-results.json'), JSON.stringify({ baseURL, generatedAt: new Date().toISOString(), results, errors }, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify({ results, errors }, null, 2));
  if (errors.length) process.exit(1);
})();