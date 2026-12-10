import type { Page } from '@playwright/test';
import { test, expect, isolate, monitorBrowserErrors, open } from '../helpers/server.ts';
import { sample } from '../fixtures/state.ts';

async function showScreen(page: Page, screen: string) {
  if (screen === 'chat') await page.getByRole('button', { name: /Альфа/ }).click();
  if (screen === 'card' || screen === 'editor') {
    await page.getByRole('button', { name: 'Контакты', exact: true }).click();
    await page.getByRole('button', { name: /Альфа/ }).click();
    if (screen === 'editor') await page.locator('#cardEdit').click();
  }
  if (screen === 'settings') await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function pixelDifference(page: Page, legacy: Buffer, modular: Buffer) {
  return page.evaluate(async images => {
    async function decode(data: string) {
      const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      try {
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context = canvas.getContext('2d');
        if (!context) throw Error('Canvas 2D недоступен');
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height);
      } finally {
        image.close();
      }
    }

    const [before, after] = await Promise.all(images.map(decode));
    if (before.width !== after.width || before.height !== after.height) throw Error('Размеры снимков различаются');
    let changed = 0;
    let maxChannelDelta = 0;
    for (let index = 0; index < before.data.length; index += 4) {
      const delta = Math.max(
        Math.abs(before.data[index] - after.data[index]),
        Math.abs(before.data[index + 1] - after.data[index + 1]),
        Math.abs(before.data[index + 2] - after.data[index + 2]),
        Math.abs(before.data[index + 3] - after.data[index + 3]),
      );
      if (delta > 0) changed++;
      maxChannelDelta = Math.max(maxChannelDelta, delta);
    }
    return { changed, maxChannelDelta, pixels: before.width * before.height };
  }, [legacy.toString('base64'), modular.toString('base64')]);
}

for (const scenario of [
  { title: 'чаты', screen: 'list' },
  { title: 'переписка', screen: 'chat' },
  { title: 'карточка', screen: 'card' },
  { title: 'редактор', screen: 'editor' },
  { title: 'настройки', screen: 'settings' },
  { title: 'мобильный чат', screen: 'chat', width: 390, height: 844 },
  { title: 'тёмная тема', screen: 'chat', theme: 'dark' },
  { title: 'узкий экран 130%', screen: 'settings', width: 320, height: 640, scale: '130' },
]) {
  test('сравнение скриншотов: ' + scenario.title, async ({ browser }, testInfo) => {
    let legacy: Buffer | undefined;
    for (const target of ['legacy', 'modular']) {
      const context = await browser.newContext({
        viewport: { width: scenario.width ?? 1280, height: scenario.height ?? 800 },
        timezoneId: 'Europe/Moscow',
        serviceWorkers: 'block',
      });
      try {
        await isolate(context);
        const errors = monitorBrowserErrors(context);
        const page = await context.newPage();
        await page.clock.setFixedTime(new Date('2024-01-15T10:00:00Z'));
        await open(page, JSON.stringify({
          ...sample,
          profile: { ...sample.profile, theme: scenario.theme ?? 'light', interfaceScale: scenario.scale ?? '100' },
        }), target);
        await showScreen(page, scenario.screen);
        const capture = await page.screenshot({
          path: testInfo.outputPath(target + '.png'), animations: 'disabled', caret: 'hide',
        });
        if (!legacy) {
          legacy = capture;
        } else {
          const diff = await pixelDifference(page, legacy, capture);
          await testInfo.attach('pixel-difference', { body: JSON.stringify(diff), contentType: 'application/json' });
          // Allow only minor Chromium rasterization differences on a small fraction of pixels.
          expect(diff.changed).toBeLessThanOrEqual(Math.ceil(diff.pixels * 0.0001));
          expect(diff.maxChannelDelta).toBeLessThanOrEqual(2);
        }
        if (process.env.GLEB_R007_CANARY === '1' && target === 'modular' && scenario.screen === 'list') {
          const late = page.waitForEvent('console', {
            predicate: message => message.text() === 'R-007 synthetic late visual error',
            timeout: 2000,
          });
          await page.evaluate(() => console.error('R-007 synthetic late visual error'));
          await late;
        }
        expect(errors, target + ': неожиданные ошибки браузера').toEqual([]);
      } finally {
        await context.close();
      }
    }
  });
}
