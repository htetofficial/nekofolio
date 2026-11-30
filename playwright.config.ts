import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: process.env.PW_BASE_URL ? 120_000 : 45_000,
  expect: {
    timeout: 12_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PW_BASE_URL || "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    serviceWorkers: "allow",
  },
  projects: [
    {
      name: "webkit-ipad-gen7",
      use: {
        ...devices["iPad (gen 7)"],
        browserName: "webkit",
      },
    },
    {
      name: "webkit-desktop-safari",
      use: {
        ...devices["Desktop Safari"],
        browserName: "webkit",
      },
    },
  ],
  webServer: process.env.PW_BASE_URL
    ? undefined
    : {
        command: "pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort",
        url: "http://127.0.0.1:4173",
        reuseExistingServer: true,
        timeout: 30_000,
      },
});
