import { describe, it, expect } from "vitest";
import { allSkills } from "@/lib/skills";
import { ensureSearchIndex, searchSkills } from "@/lib/search";

/**
 * 搜索性能基准：1676 条数据下索引构建与单次查询耗时。
 * 阈值来自产品要求：搜索响应 < 200ms。
 */
describe("搜索性能基准", () => {
  it("数据集为 1676 条", () => {
    expect(allSkills.length).toBe(1676);
  });

  it("索引构建时间合理（< 3s，jsdom 冷启动有抖动）", () => {
    const t0 = performance.now();
    ensureSearchIndex(allSkills);
    const elapsed = performance.now() - t0;
    console.log(`FlexSearch 索引构建: ${elapsed.toFixed(1)}ms`);
    expect(elapsed).toBeLessThan(3000);
  });

  it("单次搜索查询 < 200ms", () => {
    ensureSearchIndex(allSkills);
    const queries = ["pdf", "字幕", "playwright", "git", "视频", "agent"];
    const samples: number[] = [];
    for (const q of queries) {
      const t0 = performance.now();
      searchSkills(allSkills, q);
      samples.push(performance.now() - t0);
    }
    console.log(
      `查询耗时样本(ms): ${samples.map((s) => s.toFixed(1)).join(", ")}`,
    );
    for (const s of samples) {
      expect(s).toBeLessThan(200);
    }
  });
});
