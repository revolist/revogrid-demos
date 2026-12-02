import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
const { compile } = createRequire(
  new URL('../../pro-row-master/package.json', import.meta.url),
)('sass-embedded');

test('master detail status badge has readable dark contrast', async ({
  page,
}) => {
  const css = compile(
    new URL('../../pro-row-master/src/row-master.scss', import.meta.url)
      .pathname,
  ).css;
  await page.setContent(
    `<style>${css}</style><revo-grid style="--revo-grid-background:#1f1f1f;--revo-grid-cell-border:#3a3a3a"><span class="row-master-badge row-master-badge--on-track">On Track</span></revo-grid>`,
  );
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  const badge = page.locator('.row-master-badge--on-track');
  const contrast = await badge.evaluate((element) => {
    const luminance = (color: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d')!;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((value) => {
          const channel = value / 255;
          return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(element);
    const fg = luminance(style.color),
      bg = luminance(style.backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    document.querySelector('revo-grid')?.setAttribute('theme', 'darkMaterial');
  });
  await expect(badge).toHaveCSS('color', 'rgb(134, 239, 172)');
});
