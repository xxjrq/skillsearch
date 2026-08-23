import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E 配置。
 *
 * 测试对象是 `npm run build` 生成的静态导出产物的 `out/` 目录。
 * webServer 通过 scripts/e2e/serve-out.mjs 把 out/ 挂载在
 * http://127.0.0.1:4173/skillsearch/ 下，模拟 GitHub Pages 的 basePath。
 */
export default defineConfig({
  testDir: "./tests/e2e",
  // 列表页水合需渲染 1676 张卡片 + 构建搜索索引，CPU 竞争下可能超过 30s
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    // 末尾必须带 /，goto 使用不带前导 / 的相对路径才会拼在 basePath 下
    baseURL: "http://127.0.0.1:4173/skillsearch/",
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "node scripts/e2e/serve-out.mjs",
    url: "http://127.0.0.1:4173/skillsearch/",
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
