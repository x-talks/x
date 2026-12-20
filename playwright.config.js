// @ts-check
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 15000,
  retries: 0,
  reporter: 'list',
  use: {
    headless: true,
  },
  webServer: process.env.BASE_URL ? undefined : {
    command: 'hugo server -p 1313 --disableLiveReload --appendPort=false --baseURL http://localhost:1313/x/',
    url: 'http://localhost:1313/x/',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
