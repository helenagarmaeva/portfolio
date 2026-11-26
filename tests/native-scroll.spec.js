import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`scrolling leaves text and media fixed in the document at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    });
    for (const path of ['index', 'en', 'delta', 'delta-en', 'solok', 'solok-en', 'cosmospray', 'cosmospray-en', 'shelter', 'shelter-en']) {
      await page.goto(`./${path}.html`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('html')).not.toHaveClass(/motion-ready/);
      await expect(page.locator('html')).not.toHaveClass(/lenis/);
      await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
      await expect.poll(() => page.locator('[data-reveal]:not(.case-reveal-heading)').evaluateAll(els => els.every(el => getComputedStyle(el).opacity === '1'))).toBe(true);
      // Keep the pointer outside links to measure scroll effects independently of hover.
      await page.mouse.move(4, 600);
      await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
      await expect.poll(() => page.locator('[data-reveal]:not(.case-reveal-heading)').evaluateAll(els => els.every(el => getComputedStyle(el).opacity === '1'))).toBe(true);
      const movement = await page.evaluate(async () => {
        const elements = [...document.querySelectorAll('.portrait, .project-cover, .project-name, .case-media, h1, h2, p')];
        const baseline = elements.map(el => el.getBoundingClientRect().top + scrollY);
        let maximum = 0;
        for (const top of [700, 900, 600, 400, 800]) {
          scrollTo({ top, behavior: 'instant' });
          await new Promise(requestAnimationFrame);
          elements.forEach((el, i) => { maximum = Math.max(maximum, Math.abs(el.getBoundingClientRect().top + scrollY - baseline[i])); });
        }
        return maximum;
      });
      expect(movement, path).toBeLessThan(1);
      expect(await page.locator('.project-cover img, .project-name, .calendar-slide .case-media').evaluateAll(els => els.every(el => getComputedStyle(el).transform === 'none')), path).toBe(true);
    }
  });
}

test('media refraction pauses on scroll and resumes only on pointer movement', async ({ page }) => {
  for (const path of ['index', 'delta']) {
    await page.goto(`./${path}.html`);
    await expect(page.locator('.fluid-background')).toHaveAttribute('data-renderer', 'webgl');
    await page.mouse.move(350, 300);
    await page.mouse.move(900, 600, { steps: 12 });
    await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
    await expect(page.locator('.is-distorted, .is-distorted-media')).toHaveCount(0);
    await page.mouse.move(910, 610);
    if (path === 'index') await expect(page.locator('.portrait')).toHaveClass(/is-distorted/);
    else await expect.poll(() => page.locator('.is-distorted-media').count()).toBeGreaterThan(0);
  }
});
