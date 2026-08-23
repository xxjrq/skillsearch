import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "axe-core";

/**
 * 可访问性测试：用 axe-core 对关键页面跑 WCAG 2.x AA 规则。
 * axe-core 以源码注入页面执行（项目未依赖 @axe-core/playwright）。
 */

const axeSource = readFileSync(
  join(__dirname, "../../node_modules/axe-core/axe.min.js"),
  "utf-8",
);

interface AxeViolation {
  id: string;
  impact: string | null;
  description: string;
  nodes: { target: string[]; failureSummary?: string }[];
}

async function runAxe(page: import("@playwright/test").Page) {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: typeof AxeBuilder }).axe;
    return axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
  });
  return results.violations as unknown as AxeViolation[];
}

function formatViolations(violations: AxeViolation[]): string {
  return violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.description}\n` +
        v.nodes
          .slice(0, 3)
          .map((n) => `  - ${n.target.join(" ")}: ${n.failureSummary ?? ""}`)
          .join("\n"),
    )
    .join("\n");
}

const PAGES = [
  { name: "首页", path: "" },
  { name: "全部 Skill 列表页", path: "skills/" },
  { name: "分类列表页", path: "categories/" },
  { name: "分类详情页", path: "categories/ai-models-agents/" },
  { name: "Agent 页", path: "agents/claude-code/" },
  { name: "Skill 详情页", path: "skills/03-your-first-skill-md/" },
  { name: "收藏页", path: "favorites/" },
  { name: "趋势页", path: "trending/" },
  { name: "提交页", path: "submit/" },
  { name: "关于页", path: "about/" },
];

// 一次渲染全部 1676 张卡片的页面（6 万+ 节点），axe 全量扫描实测约 130s；
// 并行跑多个大页面会因 CPU 竞争进一步拖慢，故 axe 页面扫描整体串行。
const LARGE_PAGES = new Set(["", "skills/", "trending/", "agents/claude-code/"]);

test.describe("页面 axe 扫描（串行）", () => {
  test.describe.configure({ mode: "serial" });

  for (const { name, path } of PAGES) {
    test(`${name} 通过 WCAG AA（axe-core）`, async ({ page }) => {
      test.setTimeout(LARGE_PAGES.has(path) ? 600_000 : 120_000);
      await page.goto(path);
      // 等客户端水合完成再扫描
      await page.waitForLoadState("networkidle");
      const violations = await runAxe(page);
      expect(
        violations,
        `${name} 存在可访问性违规：\n${formatViolations(violations)}`,
      ).toHaveLength(0);
    });
  }
});

test("搜索结果状态下列表页仍通过 WCAG AA", async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto("skills/?q=pdf");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("status").first()).toContainText(/\d+ 个 Skill/);
  const violations = await runAxe(page);
  expect(
    violations,
    `搜索状态存在可访问性违规：\n${formatViolations(violations)}`,
  ).toHaveLength(0);
});

test("焦点状态明显：聚焦元素有可见焦点样式", async ({ page }) => {
  await page.goto("skills/");
  await expect(page.getByRole("status").first()).toContainText(/\d+ 个 Skill/);
  // 检查搜索框聚焦时有 ring 样式（focus:ring-2）
  const searchbox = page.getByRole("searchbox", { name: "搜索 Skill" });
  await searchbox.focus();
  const ringWidth = await searchbox.evaluate(
    (el) => getComputedStyle(el).boxShadow,
  );
  expect(ringWidth).not.toBe("none");
});

test("文本对比度：axe color-contrast 规则包含在上方扫描中", async () => {
  // color-contrast 属于 wcag2aa，已包含在 PAGES 扫描中。
  // 此用例仅作为显式说明占位，防止未来把 tag 集合改小。
  test.skip();
});

test("prefers-reduced-motion 时动画时长被压到近零", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("");
  const duration = await page.evaluate(() => {
    const el = document.querySelector("a");
    if (!el) return null;
    return getComputedStyle(el).transitionDuration;
  });
  // globals.css 的 reduce 媒体查询把所有 transition 压到 0.01ms
  expect(duration).toBeTruthy();
  expect(parseFloat(duration ?? "1")).toBeLessThan(0.001);
});
