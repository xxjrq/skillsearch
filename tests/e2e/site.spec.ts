import { test, expect, type Page } from "@playwright/test";

/**
 * SkillSearch 站点级 E2E 测试。
 *
 * 运行前提：`npm run build` 已生成 out/（playwright.config.ts 的
 * webServer 会把 out/ 挂到 http://127.0.0.1:4173/skillsearch/）。
 * baseURL 已含 /skillsearch 前缀，page.goto("") 即首页。
 */

/** 等待 SkillBrowser 水合完成（结果计数出现真实数字，而非 fallback 的省略号）。
 *  列表页水合需渲染 1676 张卡片 + 构建 FlexSearch 索引，并行跑测试时
 *  CPU 竞争会明显拖慢，故超时给到 45s。 */
async function waitBrowserReady(page: Page) {
  await expect(page.getByRole("status").first()).toContainText(
    /\d+ 个 Skill/,
    { timeout: 45_000 },
  );
}

test.describe("首页", () => {
  test("页面加载成功，标题与主标题正确", async ({ page }) => {
    const response = await page.goto("");
    expect(response?.ok()).toBeTruthy();
    await expect(page).toHaveTitle(/SkillSearch/);
    await expect(
      page.getByRole("heading", {
        name: "找到可信、热门、适合你的 Agent Skill",
      }),
    ).toBeVisible();
  });

  test("搜索框可见且自动聚焦", async ({ page }) => {
    await page.goto("");
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await expect(searchbox).toBeVisible();
    await expect(searchbox).toBeFocused();
  });

  test("分类网格显示 20 个分类", async ({ page }) => {
    await page.goto("");
    const section = page.getByRole("heading", { name: "按分类浏览" });
    await expect(section).toBeVisible();
    const grid = page.locator("section", { has: section }).getByRole("list");
    await expect(grid.getByRole("listitem")).toHaveCount(20);
  });

  test("Agent 快捷入口显示并可点击", async ({ page }) => {
    await page.goto("");
    // 首页 Hero 区的 Agent 快捷入口（codex / claude-code / cursor / gemini-cli / workbuddy）
    const quickLinks = page.locator('section a[href*="/agents/"]');
    await expect(quickLinks.first()).toBeVisible();
    const count = await quickLinks.count();
    expect(count).toBeGreaterThanOrEqual(5);
    const first = quickLinks.first();
    const name = await first.textContent();
    await first.click();
    await expect(page).toHaveURL(/\/agents\/[a-z-]+\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      name ?? "",
    );
  });
});

test.describe("搜索", () => {
  test("输入搜索词后显示建议列表", async ({ page }) => {
    await page.goto("");
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await searchbox.fill("pdf");
    const listbox = page.getByRole("listbox", { name: "搜索建议" });
    await expect(listbox).toBeVisible();
    expect(await listbox.getByRole("option").count()).toBeGreaterThan(0);
  });

  test("提交搜索后结果页包含匹配项", async ({ page }) => {
    await page.goto("");
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await searchbox.fill("pdf");
    await searchbox.press("Enter");
    await expect(page).toHaveURL(/\/skills\/\?q=pdf/);
    await waitBrowserReady(page);
    const cards = page.getByRole("list").last().getByRole("listitem");
    expect(await cards.count()).toBeGreaterThan(0);
    // 结果计数应小于全量 1676
    const status = await page.getByRole("status").first().textContent();
    const match = status?.match(/共 (\d+) 个/);
    expect(match).toBeTruthy();
    expect(Number(match![1])).toBeLessThan(1676);
  });

  test("无结果时显示空状态", async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await searchbox.fill("zzzz-不存在的词-qqqq");
    await expect(
      page.getByText(/没有找到与「zzzz-不存在的词-qqqq」匹配的 Skill/),
    ).toBeVisible();
  });

  test("URL 携带 q 参数时自动应用搜索", async ({ page }) => {
    await page.goto("skills/?q=playwright");
    await waitBrowserReady(page);
    await expect(
      page.getByRole("searchbox", { name: "搜索 Skill" }),
    ).toHaveValue("playwright");
  });
});

test.describe("筛选", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
  });

  test("分类筛选正确过滤", async ({ page }) => {
    const group = page.getByRole("group", { name: "按分类筛选" });
    const target = group.getByRole("button").first();
    const label = await target.textContent();
    await target.click();
    await expect(target).toHaveAttribute("aria-pressed", "true");
    // 所有可见卡片都应带该分类徽标
    const badges = page.locator("article").getByText(label ?? "", {
      exact: true,
    });
    expect(await badges.count()).toBeGreaterThan(0);
    const status = await page.getByRole("status").first().textContent();
    const match = status?.match(/共 (\d+) 个/);
    expect(Number(match![1])).toBeLessThan(1676);
  });

  test("Agent 筛选正确过滤", async ({ page }) => {
    const group = page.getByRole("group", { name: "按 Agent 平台筛选" });
    const target = group.getByRole("button", { name: "Claude Code" });
    await target.click();
    await expect(target).toHaveAttribute("aria-pressed", "true");
    const status = await page.getByRole("status").first().textContent();
    const match = status?.match(/共 (\d+) 个/);
    expect(match).toBeTruthy();
    expect(Number(match![1])).toBeLessThan(1676);
    expect(Number(match![1])).toBeGreaterThan(0);
  });

  test("组合筛选（分类 + Agent）结果不超过任一单条件", async ({ page }) => {
    const categoryGroup = page.getByRole("group", { name: "按分类筛选" });
    const agentGroup = page.getByRole("group", { name: "按 Agent 平台筛选" });

    await agentGroup.getByRole("button", { name: "Claude Code" }).click();
    const agentOnly = Number(
      (await page.getByRole("status").first().textContent())?.match(
        /共 (\d+) 个/,
      )?.[1],
    );

    await categoryGroup.getByRole("button").first().click();
    const combined = Number(
      (await page.getByRole("status").first().textContent())?.match(
        /共 (\d+) 个/,
      )?.[1],
    );
    expect(combined).toBeLessThanOrEqual(agentOnly);

    // 清除全部后恢复全量
    await page.getByRole("button", { name: "清除全部" }).click();
    const cleared = Number(
      (await page.getByRole("status").first().textContent())?.match(
        /共 (\d+) 个/,
      )?.[1],
    );
    expect(cleared).toBe(1676);
  });
});

test.describe("详情页", () => {
  test("点击 Skill 卡片进入详情页", async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
    const firstCardLink = page.locator("article h3 a").first();
    const name = await firstCardLink.textContent();
    await firstCardLink.click();
    await expect(page).toHaveURL(/\/skills\/[a-z0-9-]+\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      name ?? "",
    );
  });

  test("详情页显示完整信息", async ({ page }) => {
    await page.goto("skills/03-your-first-skill-md/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "简介" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "分类与标签" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "兼容 Agent" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "来源信息" }),
    ).toBeVisible();
    // JSON-LD 结构化数据存在
    const jsonLd = page.locator('script[type="application/ld+json"]');
    expect(await jsonLd.count()).toBeGreaterThan(0);
  });

  test("面包屑导航正确", async ({ page }) => {
    await page.goto("skills/03-your-first-skill-md/");
    const breadcrumb = page.getByRole("navigation", { name: "面包屑" });
    await expect(breadcrumb).toBeVisible();
    await expect(breadcrumb.getByRole("link", { name: "首页" })).toHaveAttribute(
      "href",
      /\/skillsearch\/$/,
    );
    const categoryLink = breadcrumb.getByRole("link").nth(1);
    await expect(categoryLink).toHaveAttribute(
      "href",
      /\/categories\/[a-z-]+\/$/,
    );
    // 点击分类链接进入对应分类页
    await categoryLink.click();
    await expect(page).toHaveURL(/\/categories\/[a-z-]+\/$/);
  });
});

test.describe("收藏", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitBrowserReady(page);
  });

  test("点击收藏按钮添加收藏", async ({ page }) => {
    const favButton = page
      .locator("article")
      .first()
      .getByRole("button", { name: /^收藏 / });
    await favButton.click();
    await expect(
      page.locator("article").first().getByRole("button", { name: /^取消收藏 / }),
    ).toHaveAttribute("aria-pressed", "true");
    const stored = await page.evaluate(() =>
      window.localStorage.getItem("skillsearch-favorites"),
    );
    expect(JSON.parse(stored ?? "[]").length).toBe(1);
  });

  test("收藏页显示已收藏 Skill", async ({ page }) => {
    const firstCard = page.locator("article").first();
    const name = await firstCard.locator("h3 a").textContent();
    await firstCard.getByRole("button", { name: /^收藏 / }).click();
    await page.goto("favorites/");
    await expect(page.getByRole("status")).toContainText("共 1 个收藏");
    await expect(page.locator("article h3 a")).toHaveText(name ?? "");
  });

  test("移除收藏正确", async ({ page }) => {
    const firstCard = page.locator("article").first();
    await firstCard.getByRole("button", { name: /^收藏 / }).click();
    await page.goto("favorites/");
    await expect(page.getByRole("status")).toContainText("共 1 个收藏");
    await page
      .locator("article")
      .first()
      .getByRole("button", { name: /^取消收藏 / })
      .click();
    await expect(page.getByText("还没有收藏任何 Skill")).toBeVisible();
    const stored = await page.evaluate(() =>
      window.localStorage.getItem("skillsearch-favorites"),
    );
    expect(JSON.parse(stored ?? "[]").length).toBe(0);
  });

  test("详情页收藏与收藏页同步", async ({ page }) => {
    await page.goto("skills/03-your-first-skill-md/");
    await page
      .getByRole("button", { name: "收藏 03-your-first-skill.md" })
      .click();
    await expect(
      page.getByRole("button", { name: "取消收藏 03-your-first-skill.md" }),
    ).toHaveAttribute("aria-pressed", "true");
    const stored = await page.evaluate(() =>
      window.localStorage.getItem("skillsearch-favorites"),
    );
    expect(JSON.parse(stored ?? "[]")).toContain("03-your-first-skill-md");
    await page.goto("favorites/");
    await expect(page.getByRole("status")).toContainText("共 1 个收藏");
    await expect(page.locator("article h3 a")).toHaveText(
      "03-your-first-skill.md",
    );
  });
});

test.describe("导航", () => {
  test("顶部导航链接正确", async ({ page }) => {
    await page.goto("");
    const nav = page.getByRole("navigation", { name: "主导航" });
    await expect(nav.getByRole("link", { name: "分类" })).toHaveAttribute(
      "href",
      /\/categories\/$/,
    );
    await expect(nav.getByRole("link", { name: "趋势" })).toHaveAttribute(
      "href",
      /\/trending\/$/,
    );
    await expect(nav.getByRole("link", { name: "精选" })).toHaveAttribute(
      "href",
      /\/skills\/$/,
    );
    await expect(nav.getByRole("link", { name: "提交" })).toHaveAttribute(
      "href",
      /\/submit\/$/,
    );
    await nav.getByRole("link", { name: "分类" }).click();
    await expect(page).toHaveURL(/\/categories\/$/);
  });

  test("分类页导航正确", async ({ page }) => {
    await page.goto("categories/");
    const firstCategory = page
      .getByRole("list")
      .first()
      .getByRole("link")
      .first();
    await firstCategory.click();
    await expect(page).toHaveURL(/\/categories\/[a-z-]+\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("Agent 页导航正确", async ({ page }) => {
    await page.goto("agents/claude-code/");
    await expect(page).toHaveURL(/\/agents\/claude-code\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Claude Code",
    );
  });

  test("Logo 返回首页", async ({ page }) => {
    await page.goto("skills/");
    await page.getByRole("link", { name: "SkillSearch" }).first().click();
    await expect(page).toHaveURL(/\/skillsearch\/$/);
  });
});

test.describe("键盘操作", () => {
  test("按 / 聚焦搜索框，Esc 失焦", async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
    // 先让焦点离开输入框
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("/");
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await expect(searchbox).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(searchbox).not.toBeFocused();
  });

  test("键盘可完成搜索、筛选与打开详情", async ({ page }) => {
    await page.goto("skills/");
    await waitBrowserReady(page);
    const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
    await searchbox.click();
    await page.keyboard.type("pdf");
    // Tab 移动到筛选区第一个分类按钮并激活
    const categoryGroup = page.getByRole("group", { name: "按分类筛选" });
    const chip = categoryGroup.getByRole("button").first();
    await chip.focus();
    await page.keyboard.press("Enter");
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    // 键盘打开第一张卡片
    const firstCardLink = page.locator("article h3 a").first();
    await firstCardLink.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/skills\/[a-z0-9-]+\/$/);
  });

  test("键盘可完成收藏", async ({ page }) => {
    // 先清空收藏再加载页面，避免 useFavorites 的内存缓存与 localStorage 不一致
    await page.goto("skills/");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await waitBrowserReady(page);
    const favButton = page
      .locator("article")
      .first()
      .getByRole("button", { name: /收藏 / });
    await favButton.focus();
    await page.keyboard.press("Enter");
    // 收藏后按钮名变为「取消收藏 …」，用 aria-pressed 断言状态
    await expect(favButton).toHaveAttribute("aria-pressed", "true");
  });

  test("跳到主要内容链接可用", async ({ page }) => {
    await page.goto("");
    // 首页搜索框 autoFocus，先把焦点显式移回 body，使 Tab 从文档起点开始
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      document.body.tabIndex = -1;
      document.body.focus();
    });
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "跳到主要内容" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeVisible();
  });
});
