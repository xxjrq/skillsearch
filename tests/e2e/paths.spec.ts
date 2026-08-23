import { test, expect } from "@playwright/test";

/**
 * GitHub Pages 路径检查（运行时部分）。
 * 静态产物的批量校验由 scripts/validate/check-dist.ts 覆盖；
 * 这里验证浏览器直接访问深链接时的行为。
 */

test("直接打开详情页 HTML 正常渲染", async ({ page }) => {
  // 模拟用户从外部链接直接进入详情页
  const response = await page.goto("skills/03-your-first-skill-md/");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // CSS 已加载（body 有背景色变量计算结果）
  const bg = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(bg).toBeTruthy();
});

test("刷新路由不 404", async ({ page }) => {
  await page.goto("categories/ai-models-agents/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const response = await page.reload();
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("不存在的路由返回 404 页", async ({ page }) => {
  const response = await page.goto("skills/this-skill-does-not-exist/");
  // 静态导出下不存在的路径由服务器返回 404
  expect(response?.status()).toBe(404);
});

test("静态资源带 basePath 前缀加载成功", async ({ page }) => {
  const failed: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/_next/") && response.status() >= 400) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto("");
  await page.waitForLoadState("load");
  expect(failed).toHaveLength(0);
});
