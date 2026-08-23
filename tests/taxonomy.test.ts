import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  categoriesSchema,
  agentsSchema,
  tagAliasesSchema,
  PRIMARY_CATEGORY_SLUGS,
  AGENT_SLUGS,
} from "../src/lib/schemas/skill.js";

const TAXONOMY_DIR = resolve(import.meta.dirname, "../data/taxonomy");

function loadJson(filename: string) {
  return JSON.parse(readFileSync(resolve(TAXONOMY_DIR, filename), "utf-8"));
}

describe("categories.json", () => {
  const raw = loadJson("categories.json");
  const result = categoriesSchema.safeParse(raw);

  it("通过 Zod Schema 验证", () => {
    expect(result.success).toBe(true);
    if (!result.success) {
      console.error(result.error.issues);
    }
  });

  const cats = result.success ? result.data : [];

  it("一级分类恰好 20 个", () => {
    expect(cats).toHaveLength(20);
  });

  it("一级分类 slug 与枚举完全一致", () => {
    const slugs = cats.map((c) => c.slug).sort();
    const expected = [...PRIMARY_CATEGORY_SLUGS].sort();
    expect(slugs).toEqual(expected);
  });

  it("无重复一级 slug", () => {
    const slugs = cats.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("每个一级分类至少有 1 个二级分类", () => {
    for (const cat of cats) {
      expect(
        cat.children.length,
        `一级分类 "${cat.slug}" 没有二级分类`
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it("二级分类总数 >= 100", () => {
    const total = cats.reduce((sum, cat) => sum + cat.children.length, 0);
    expect(total).toBeGreaterThanOrEqual(100);
  });

  it("无重复二级 slug", () => {
    const allSlugs: string[] = [];
    for (const cat of cats) {
      for (const child of cat.children) {
        allSlugs.push(child.slug);
      }
    }
    const duplicates = allSlugs.filter(
      (slug, i) => allSlugs.indexOf(slug) !== i
    );
    expect(duplicates).toEqual([]);
  });

  it("二级 slug 不与一级 slug 重复", () => {
    const primarySlugs = new Set<string>(cats.map((c) => c.slug));
    for (const cat of cats) {
      for (const child of cat.children) {
        expect(
          primarySlugs.has(child.slug),
          `二级 slug "${child.slug}" 与一级分类重复`
        ).toBe(false);
      }
    }
  });

  it("无同义重复二级分类（中文名不重复）", () => {
    const names: string[] = [];
    for (const cat of cats) {
      for (const child of cat.children) {
        names.push(child.name_zh);
      }
    }
    const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
    expect(duplicates).toEqual([]);
  });

  it("每个一级分类有中文名、英文名、图标和描述", () => {
    for (const cat of cats) {
      expect(cat.name_zh.length).toBeGreaterThan(0);
      expect(cat.name_en.length).toBeGreaterThan(0);
      expect(cat.icon.length).toBeGreaterThan(0);
      expect(cat.description.length).toBeGreaterThan(0);
    }
  });

  it("每个二级分类有中文名和英文名", () => {
    for (const cat of cats) {
      for (const child of cat.children) {
        expect(child.name_zh.length).toBeGreaterThan(0);
        expect(child.name_en.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("agents.json", () => {
  const raw = loadJson("agents.json");
  const result = agentsSchema.safeParse(raw);

  it("通过 Zod Schema 验证", () => {
    expect(result.success).toBe(true);
  });

  it("恰好 8 个 Agent 平台", () => {
    const agents = result.success ? result.data : [];
    expect(agents).toHaveLength(8);
  });

  it("Agent slug 与枚举完全一致", () => {
    const agents = result.success ? result.data : [];
    const slugs = agents.map((a) => a.slug).sort();
    const expected = [...AGENT_SLUGS].sort();
    expect(slugs).toEqual(expected);
  });

  it("每个 Agent 有中文名、英文名和图标", () => {
    const agents = result.success ? result.data : [];
    for (const agent of agents) {
      expect(agent.name_zh.length).toBeGreaterThan(0);
      expect(agent.name_en.length).toBeGreaterThan(0);
      expect(agent.icon.length).toBeGreaterThan(0);
    }
  });
});

describe("tag-aliases.json", () => {
  const raw = loadJson("tag-aliases.json");
  const result = tagAliasesSchema.safeParse(raw);

  it("通过 Zod Schema 验证", () => {
    expect(result.success).toBe(true);
  });

  it("包含至少 30 个标准标签", () => {
    const data = result.success ? result.data : { aliases: {} };
    const keys = Object.keys(data.aliases);
    expect(keys.length).toBeGreaterThanOrEqual(30);
  });

  it("每个标准标签至少有 1 个同义词", () => {
    const data = result.success ? result.data : { aliases: {} };
    for (const [key, synonyms] of Object.entries(data.aliases)) {
      expect(
        synonyms.length,
        `标签 "${key}" 没有同义词`
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it("同义词不跨标准标签重复", () => {
    const data = result.success ? result.data : { aliases: {} };
    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const [standard, synonyms] of Object.entries(data.aliases)) {
      for (const syn of synonyms) {
        const lower = syn.toLowerCase();
        if (seen.has(lower)) {
          duplicates.push(
            `"${syn}" 同时出现在 "${seen.get(lower)}" 和 "${standard}"`
          );
        }
        seen.set(lower, standard);
      }
    }
    expect(duplicates).toEqual([]);
  });
});
