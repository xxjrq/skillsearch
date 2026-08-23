import { test, expect } from "@playwright/test";

/**
 * 安全检查（运行时部分）。
 *
 * 仓库级敏感信息扫描由 scripts/validate/check-security.mjs 覆盖；
 * 这里验证浏览器侧的 XSS 防护面。
 */

test("JSON-LD 注入安全：< 被转义为 \\u003c，无 </script> 逃逸", async ({
  page,
}) => {
  // skill-template-1 的 summary_zh 含 "<占位符>"，是现成的转义测试样本
  const response = await page.goto("skills/skill-template-1/");
  expect(response?.ok()).toBeTruthy();
  const html = await page.content();
  // 提取所有 JSON-LD script 内容，确认没有未转义的 <
  const jsonLdBlocks = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((m) => m[1]);
  expect(jsonLdBlocks.length).toBeGreaterThan(0);
  for (const block of jsonLdBlocks) {
    expect(block).not.toContain("<");
    // 且可解析为合法 JSON
    expect(() => JSON.parse(block)).not.toThrow();
  }
});

test("搜索输入的 HTML/脚本被原样转义显示，不执行", async ({ page }) => {
  await page.goto("skills/");
  await expect(page.getByRole("status").first()).toContainText(
    /\d+ 个 Skill/,
    { timeout: 30_000 },
  );
  const payload = '<img src=x onerror="window.__xss=1">';
  const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
  await searchbox.fill(payload);
  // 空状态文案会回显搜索词，验证其作为纯文本渲染
  await expect(page.getByText(/没有找到与「/)).toBeVisible();
  const xss = await page.evaluate(
    () => (window as unknown as { __xss?: number }).__xss,
  );
  expect(xss).toBeUndefined();
  // 页面中不应出现由输入生成的 img 节点
  expect(await page.locator('img[src="x"]').count()).toBe(0);
});

test("URL 中的恶意 query 参数不执行脚本", async ({ page }) => {
  await page.goto(
    "skills/?q=%3Cscript%3Ewindow.__xss%3D1%3C/script%3E",
  );
  await page.waitForLoadState("load");
  const xss = await page.evaluate(
    () => (window as unknown as { __xss?: number }).__xss,
  );
  expect(xss).toBeUndefined();
});

test("外部链接带 rel=noopener noreferrer", async ({ page }) => {
  await page.goto("skills/03-your-first-skill-md/");
  const external = page.locator('a[target="_blank"]');
  const count = await external.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const rel = await external.nth(i).getAttribute("rel");
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  }
});
