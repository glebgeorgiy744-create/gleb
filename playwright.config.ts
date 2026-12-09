import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const outputDir = mkdtempSync(join(tmpdir(), 'gleb-playwright-'));

export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir,
  projects: [
    { name: 'modular', testMatch: '**/{e2e,known-defects,visual,browser}/*.spec.ts' },
    { name: 'legacy', testMatch: '**/{e2e,known-defects}/*.spec.ts' },
  ],
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:41739',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
    launchOptions: { env: { ...process.env, CHROME_LOG_FILE: join(outputDir, 'chromium.log') } },
  },
});
