import { expect, test } from '@playwright/test';

const targets = [
  ['product-kpis', '.rv-metric-stack__value.is-negative'],
  ['supplier-quality', '.quality-summary__item--score > span'],
  ['brand-scorecard', '.brand-value.good.strong'],
  ['brand-scorecard', '.brand-value.bad.strong'],
  ['brand-scorecard', '.brand-value.good:not(.strong)'],
  ['brand-scorecard', '.brand-value.bad:not(.strong)'],
] as const;

for (const [demo, selector] of targets) {
  test(`${demo} ${selector} has sufficient dark contrast`, async ({ page }) => {
    await page.goto(`/previews/${demo}/javascript/`);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    const target = page.locator(selector).first();
    await expect(target).toBeVisible();
    const contrast = await target.evaluate((element) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d')!;
      const backgrounds: string[] = [];
      for (let node: Element | null = element; node; node = node.parentElement)
        backgrounds.unshift(getComputedStyle(node).backgroundColor);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 1, 1);
      for (const background of backgrounds) {
        context.fillStyle = background;
        context.fillRect(0, 0, 1, 1);
      }
      const background = Array.from(
        context.getImageData(0, 0, 1, 1).data,
      ).slice(0, 3);
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(element).color;
      context.fillRect(0, 0, 1, 1);
      const foreground = Array.from(
        context.getImageData(0, 0, 1, 1).data,
      ).slice(0, 3);
      const luminance = (rgb: number[]) =>
        rgb
          .map((value) => value / 255)
          .map((value) =>
            value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
          )
          .reduce(
            (sum, value, index) =>
              sum + value * [0.2126, 0.7152, 0.0722][index],
            0,
          );
      const a = luminance(background),
        b = luminance(foreground);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });
}
