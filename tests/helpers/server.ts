import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test as base, expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

const host = '127.0.0.1';
const port = 41739;
const origin = `http://${host}:${port}`;
export const key = 'gleb_messenger_v02';

const resources = new Map<string, readonly [string, string]>([
  ['/legacy', ['gleb-messenger-prototype.html', 'text/html']],
  ['/', ['public/index.html', 'text/html']],
  ['/css/app.css', ['public/css/app.css', 'text/css']],
  ...[
    'app', 'state', 'storage', 'validation', 'contacts', 'messages', 'profile', 'settings', 'photos',
    'ui/dom', 'ui/list', 'ui/contacts', 'ui/settings', 'ui/chat', 'ui/recovery',
  ].map(name => ['/js/' + name + '.js', ['public/js/' + name + '.js', 'text/javascript']] as const),
] as const);

export async function isolate(context: BrowserContext) {
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
}

export const test = base.extend<object, { server: void }>({
  server: [async ({}, use) => {
    const assets = new Map(await Promise.all(
      Array.from(resources, async ([url, [path, mime]]) =>
        [url, { body: await readFile(new URL('../../' + path, import.meta.url)), mime }] as const),
    ));
    const server = createServer((request, response) => {
      const asset = assets.get(request.url ?? '');
      if (request.method !== 'GET' || !asset || request.headers.host !== `${host}:${port}`) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'Content-Type': asset.mime + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      }).end(asset.body);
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
    await isolate(context);
    const errors: string[] = [];
    context.on('page', page => {
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
      });
    });
    await use(context);
    expect(errors, 'Неожиданные ошибки браузера').toEqual([]);
  },
});

export { expect };

export async function open(page: Page, raw?: string, target = test.info().project.name) {
  if (raw !== undefined) {
    await page.route(origin + '/seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), { times: 1 });
    await page.goto(origin + '/seed');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  }
  if (target === 'legacy') {
    await page.goto(origin + '/legacy');
    return;
  }
  const moduleResponse = page.waitForResponse(origin + '/js/app.js');
  await page.goto(origin + '/');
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
