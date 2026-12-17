import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  webServer: {
    command: "npm run start -- -p 3127 -H 127.0.0.1",
    url: "http://127.0.0.1:3127",
    reuseExistingServer: true,
    timeout: 60000,
  },
  use: {
    baseURL: "http://127.0.0.1:3127",
    channel: process.env.MARGIN_CHROMIUM ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 840 } } },
    {
      name: "phone",
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: "reduce",
      },
    },
  ],
});
