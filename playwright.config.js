const { defineConfig } = require('@playwright/test');
const url='http://localhost:'+(process.env.PORT||3000);
module.exports = defineConfig({
  testDir: './tests',
  timeout: 60000,
  expect: { timeout: 15000 },
  use: { baseURL: url, channel: 'msedge', viewport: { width: 1440, height: 1000 }, screenshot: 'only-on-failure' },
  webServer: { command: 'npm run start', url: url, reuseExistingServer: !process.env.CI },
});
