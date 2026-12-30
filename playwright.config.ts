import { defineConfig } from "@playwright/test";
const mirror = process.env.GITHUB_PAGES === "true";
const baseURL = "http://127.0.0.1:4472" + (mirror ? "/Personal-Website/" : "/");
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  reporter: "list",
  timeout: 45000,
  webServer: [
    { command: "node tests/serve.mjs", url: baseURL },
    { command: "node tests/studio-fixture.mjs", url: "http://127.0.0.1:4390/" }
  ],
  use: {
    baseURL,
    channel: process.platform === "win32" ? "chrome" : undefined,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] }
  }
});
