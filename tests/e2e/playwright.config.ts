import { defineConfig, devices } from "@playwright/test";

const PORT = 18294;

export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { trace: "retain-on-failure" },
  projects: [
    // The functions of both packages that need no page.
    { name: "unit", testDir: "../unit" },
    // Both packages as an app installs them: the demo's build, which takes
    // what they export, against the service it invents.
    {
      name: "demo",
      testDir: "./demo",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://127.0.0.1:${PORT}`,
      },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -w ui-demo -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: "../..",
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
