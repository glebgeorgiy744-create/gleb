import { test, expect, open } from '../helpers/server.ts';
import { sample } from '../fixtures/state.ts';

for (const [width, height, scale] of [[1280, 800, '100'], [390, 844, '100'], [320, 640, '100'], [320, 640, '130']] as const) {
  test(`раскладка ${width} × ${height} при ${scale}%`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, JSON.stringify({ ...sample, profile: { ...sample.profile, interfaceScale: scale } }));
    const rail = page.locator('.rail');
    const main = page.locator('#main');
    const checkWidth = () => page.evaluate(() => {
      const app = document.querySelector('#app')!;
      return Math.max(document.documentElement.scrollWidth - innerWidth, app.scrollWidth - app.clientWidth);
    });
    await expect(page.locator('#search')).toBeVisible();
    await expect(page.locator('#addBtn')).toBeVisible();
    expect(await checkWidth()).toBeLessThanOrEqual(2);
    await page.getByRole('button', { name: /Альфа/ }).click();
    await expect(main).toBeVisible();
    if (width <= 680) await expect(rail).toBeHidden();
    else await expect(rail).toBeVisible();
    await expect(page.locator('#draft')).toBeVisible();
    await expect(page.locator('#config')).toBeVisible();
    expect(await checkWidth()).toBeLessThanOrEqual(2);
    await page.locator('#back').click();
    await expect(rail).toBeVisible();
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await expect(page.locator('#openScale')).toBeVisible();
    expect(await checkWidth()).toBeLessThanOrEqual(2);
  });
}
