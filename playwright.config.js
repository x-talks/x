// @ts-check
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  // tests that visit several pages need more time over the real internet than on localhost
  timeout: process.env.BASE_URL ? 45000 : 30000,
  // against the live site or on a busy CI runner a slow response must not fail the run; flaky tests are still reported
  retries: process.env.BASE_URL || process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    headless: true,
  },
  webServer: process.env.BASE_URL ? undefined : {
    command: 'hugo server -p 1313 --renderToMemory --disableLiveReload --appendPort=false --baseURL http://localhost:1313/x/',
    url: 'http://localhost:1313/x/',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
