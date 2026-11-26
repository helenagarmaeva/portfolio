import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`case headings animate once while ordinary copy stays static at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    });
    for (const path of ['delta', 'delta-en', 'solok', 'solok-en', 'cosmospray', 'cosmospray-en', 'shelter', 'shelter-en']) {
      await page.goto(`./${path}.html`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('h1 .reveal-letter').first()).toBeAttached();
      const heading = page.locator('.case-body h2').last();
      const letter = heading.locator('.reveal-letter').first();
      await expect(heading).not.toHaveClass(/is-visible/);
      expect(await letter.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)).toBeGreaterThan(10);
      expect(await page.locator('.case-body p .reveal-letter, .case-body p .reveal-line')).toHaveCount(0);
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toHaveClass(/is-visible/);
      await expect(letter).not.toHaveCSS('transition-duration', '0s');
      await expect.poll(() => letter.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)).toBe(0);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await heading.scrollIntoViewIfNeeded();
      expect(await letter.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)).toBe(0);
      await page.setViewportSize({ width: width + 10, height: 900 });
      await expect(heading).toHaveClass(/is-instant/);
      await expect(letter).toHaveCSS('transition-duration', '0s');
      await page.setViewportSize({ width, height: 900 });
    }
  });
}
