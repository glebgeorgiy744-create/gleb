import { test, expect, isolate, monitorBrowserErrors } from '../helpers/server.ts';

test('R-007: manual visual context detects console and page errors', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await isolate(context);
    const errors = monitorBrowserErrors(context);
    const page = await context.newPage();
    await page.setContent('<script>console.error("synthetic console error"); throw new Error("synthetic page error");</script>');
    await expect.poll(() => errors).toEqual(['synthetic console error', 'synthetic page error']);
  } finally {
    await context.close();
  }
});
