import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  workers: 2,
  use: {
    baseURL: 'http://localhost:4322',
    channel: 'chrome',
    // GitHub's machines have no graphics card, so they draw in software.
    launchOptions: { args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=gl', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'npx astro build && npx astro preview --port 4322 --ignore-lock', url: 'http://localhost:4322', reuseExistingServer: false, timeout: 120_000 },
});
