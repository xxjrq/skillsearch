import { test, expect } from "@playwright/test";

/**
 * 性能检查。
 *
 * - 搜索性能：在页面内通过 UI 测量搜索输入到结果更新的端到端耗时；
 *   纯 FlexSearch 索引/查询耗时由 vitest 基准（tests/perf.test.ts）覆盖。
 * - 页面性能：用 PerformanceObserver 采集 LCP / CLS（Chromium）。
 *   注意：本地静态服务器无网络延迟，数值仅作回归参考，阈值按任务要求卡线。
 */

test.describe("搜索性能", () => {
  test("1676 条数据下搜索输入到结果更新 < 200ms（去抖后）", async ({
    page,
  }) => {
    await page.goto("skills/");
    await expect(page.getByRole("status").first()).toContainText(
      /\d+ 个 Skill/,
      { timeout: 30_000 },
    );

    // 水合后索引已构建。用 performance.now 在页面内测量：
    // 直接派发 input 事件，测量从输入到 DOM 结果计数变化的时间。
    const elapsed = await page.evaluate(async () => {
      const input = document.querySelector<HTMLInputElement>(
        'input[role="searchbox"]',
      );
      const status = document.querySelector<HTMLElement>('[role="status"]');
      if (!input || !status) throw new Error("searchbox/status not found");
      const before = status.textContent ?? "";
      const t0 = performance.now();
      // 走 React 受控组件的 native setter，模拟一次完整输入
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(input, "pdf");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      // 等结果计数变化
      await new Promise<void>((resolve) => {
        const check = () => {
          if (status.textContent !== before) return resolve();
          requestAnimationFrame(check);
        };
        check();
      });
      return performance.now() - t0;
    });
    console.log(`搜索输入到结果更新: ${elapsed.toFixed(1)}ms`);
    expect(elapsed).toBeLessThan(200);
  });
});

test.describe("页面性能", () => {
  test("首页 LCP < 2.5s 且 CLS < 0.1", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __lcp: number; __cls: number };
      w.__lcp = 0;
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          w.__lcp = entry.startTime;
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const e = entry as PerformanceEntry & {
            hadRecentInput?: boolean;
            value?: number;
          };
          if (!e.hadRecentInput) w.__cls += e.value ?? 0;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("");
    await page.waitForLoadState("load");
    await page.waitForTimeout(3000);
    const { lcp, cls } = await page.evaluate(() => {
      const w = window as unknown as { __lcp: number; __cls: number };
      return { lcp: w.__lcp, cls: w.__cls };
    });
    console.log(`首页 LCP: ${lcp.toFixed(0)}ms, CLS: ${cls.toFixed(4)}`);
    expect(lcp).toBeGreaterThan(0);
    expect(lcp).toBeLessThan(2500);
    expect(cls).toBeLessThan(0.1);
  });

  test("静态资源大小合理", async ({ page }) => {
    test.setTimeout(120_000);
    const resources: { url: string; size: number }[] = [];
    page.on("response", async (response) => {
      if (!response.url().includes("/_next/static/")) return;
      try {
        const body = await response.body();
        resources.push({ url: response.url(), size: body.length });
      } catch {
        // 忽略已关闭的连接
      }
    });
    await page.goto("");
    await page.waitForLoadState("load");
    const jsTotal = resources
      .filter((r) => r.url.endsWith(".js"))
      .reduce((a, r) => a + r.size, 0);
    const cssTotal = resources
      .filter((r) => r.url.endsWith(".css"))
      .reduce((a, r) => a + r.size, 0);
    console.log(
      `首页 JS 总量: ${(jsTotal / 1024).toFixed(0)}KB, CSS 总量: ${(cssTotal / 1024).toFixed(0)}KB`,
    );
    // 本地未压缩传输，阈值按未压缩给：JS < 3MB，CSS < 200KB
    expect(jsTotal).toBeLessThan(3 * 1024 * 1024);
    expect(cssTotal).toBeLessThan(200 * 1024);
  });
});
