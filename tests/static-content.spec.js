import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`all page content is visible immediately without entrance animations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    });
    for (const path of ['index', 'en', 'delta', 'delta-en', 'solok', 'solok-en', 'cosmospray', 'cosmospray-en', 'shelter', 'shelter-en']) {
      await page.goto(`./${path}.html`);
      await expect(page.locator('html')).not.toHaveClass(/motion-ready/);
      await expect(page.locator('.reveal-letter, .reveal-line, .reveal-text')).toHaveCount(0);
      const content = page.locator('[data-reveal], h1, h2, h3, .cue-arrow');
      expect(await content.evaluateAll(els => els.every(el => {
        const style = getComputedStyle(el);
        return style.opacity === '1' && style.animationName === 'none';
      })), path).toBe(true);
      await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      expect(await content.evaluateAll(els => els.every(el => getComputedStyle(el).opacity === '1')), path).toBe(true);
      await expect(page.locator('.reveal-letter, .reveal-line, .reveal-text')).toHaveCount(0);
    }
  });
}
