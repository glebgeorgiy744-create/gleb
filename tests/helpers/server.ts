import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test as base, expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { createGlebServer, listen, LOOPBACK, stop } from '../../src/server/server.ts';

const legacyPort = 41739;
const modularPort = 41740;
const legacyOrigin = 'http://' + LOOPBACK + ':' + legacyPort;
const modularOrigin = 'http://' + LOOPBACK + ':' + modularPort;
export const key = 'gleb_messenger_v02';

export async function isolate(context: BrowserContext) {
  await context.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    return origin === legacyOrigin || origin === modularOrigin ? route.continue() : route.abort();
  });
}

export function monitorBrowserErrors(context: BrowserContext): string[] {
  const errors: string[] = [];
  context.on('page', page => {
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
  });
  return errors;
}

export const test = base.extend<object, { server: void }>({
  server: [async ({}, use) => {
    const html = await readFile(new URL('../../gleb-messenger-prototype.html', import.meta.url));
    const legacy = createServer((request, response) => {
      if (request.method !== 'GET' || request.url !== '/legacy' || request.headers.host !== LOOPBACK + ':' + legacyPort) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      }).end(html);
    });
    const modular = await createGlebServer({ syntheticCompatibility: true });
    try {
      await listen(legacy, legacyPort);
      await listen(modular, modularPort);
      await use();
    } finally {
      await Promise.all([stop(legacy), stop(modular)]);
    }
  }, { scope: 'worker', auto: true }],

  context: async ({ context }, use) => {
    await isolate(context);
    const errors = monitorBrowserErrors(context);
    await use(context);
    expect(errors, 'Неожиданные ошибки браузера').toEqual([]);
  },
});

export { expect };

export async function open(page: Page, raw?: string, target = test.info().project.name) {
  const origin = target === 'legacy' ? legacyOrigin : modularOrigin;
  if (raw !== undefined) {
    await page.route(origin + '/seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), { times: 1 });
    await page.goto(origin + '/seed');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  }
  if (target === 'legacy') {
    await page.goto(legacyOrigin + '/legacy');
    return;
  }
  const moduleResponse = page.waitForResponse(modularOrigin + '/js/app.js');
  await page.goto(modularOrigin + '/');
  const response = await moduleResponse;
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/javascript');
  await expect(page.locator('script[type="module"][src="./js/app.js"]')).toHaveCount(1);
}

export function stored(page: Page) {
  return page.evaluate(key => localStorage.getItem(key), key);
}

export async function refuseWrites(page: Page) {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Synthetic quota failure', 'QuotaExceededError'); };
  });
}
