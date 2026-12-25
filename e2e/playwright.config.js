// @ts-check
const { defineConfig, devices } = require("@playwright/test");

const API = "http://localhost:5055";
const APP = "http://localhost:5175";

module.exports = defineConfig({
  testDir: "./tests",
  // The tests share one seeded database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: APP,
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node stack.cjs",
      url: `${API}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      stdout: "pipe",
    },
    {
      command: "npm --prefix ../client run dev -- --port 5175 --strictPort",
      url: APP,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { VITE_BACKEND_URL: API },
    },
  ],
});
