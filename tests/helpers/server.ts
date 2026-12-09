import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const host = '127.0.0.1';
const port = 41739;
const origin = `http://${host}:${port}`;
export const key = 'gleb_messenger_v02';

export const test = base.extend<object, { server: void }>({
  server: [async ({}, use) => {
    const html = await readFile(new URL('../../gleb-messenger-prototype.html', import.meta.url));
    const server = createServer((request, response) => {
      if (request.method !== 'GET' || request.url !== '/' || request.headers.host !== `${host}:${port}`) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      }).end(html);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, resolve);
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
        throw new Error(`Тестовый порт ${host}:${port} занят`, { cause: error });
      }
      throw error;
    }
    try {
      await use();
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
        server.closeAllConnections();
      });
    }
  }, { scope: 'worker', auto: true }],

  context: async ({ context }, use) => {
    await context.route('**/*', route =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await use(context);
  },
});

export { expect };

export async function open(page: Page, raw?: string) {
  if (raw !== undefined) {
    await page.route(origin + '/seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), { times: 1 });
    await page.goto('/seed');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  }
  await page.goto('/');
}

export function stored(page: Page) {
  return page.evaluate(key => localStorage.getItem(key), key);
}

export async function refuseWrites(page: Page) {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Synthetic quota failure', 'QuotaExceededError'); };
  });
}
