import { defineConfig } from '@playwright/test';

export default defineConfig({
  globalSetup: './setup.mjs',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: 'list',
  outputDir: './results',
  use: {
    baseURL: 'http://127.0.0.1:5678',
    browserName: 'chromium',
    testIdAttribute: 'data-test-id',
    viewport: { width: 1540, height: 1000 },
    colorScheme: 'light',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
});
