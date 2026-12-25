import { defineConfig } from '@playwright/test';
const baseURL = process.env.E2E_URL || 'http://127.0.0.1:8000';
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname))
  throw Error('Для тестов используйте локальную копию');
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 6000 },
  use: {
    baseURL,
    channel: process.env.CHROME_CHANNEL,
    actionTimeout: 7000,
    screenshot: 'only-on-failure',
  },
});
