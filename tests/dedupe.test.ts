import { describe, it, expect } from "vitest";
import { skillSchema } from "../src/lib/schemas/skill.js";

/**
 * 去重逻辑测试框架。
 *
 * 当 Agent B 完成 scripts/dedupe/ 后，这些测试应扩展为
 * 调用实际的去重函数。当前提供基础测试结构和
 * 基于 Schema 层面的唯一性约束验证。
 */

function makeSkill(id: string, slug: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug,
    name: `Skill ${slug}`,
    summary_zh: `${slug} 的说明`,
    summary_en: null,
    primary_category: "programming",
    secondary_categories: ["frontend"],
    tags: ["测试", "工具"],
    languages: ["zh"],
    compatible_agents: ["universal"],
    source_kind: "official-repo",
    source_url: "https://github.com/example/repo",
    repository_url: "https://github.com/example/repo",
    skill_path: slug,
    publisher: "example",
    official: false,
    license: "MIT",
    github_stars: null,
    github_forks: null,
    github_updated_at: null,
    collected_at: "2026-08-23T00:00:00Z",
    verification_status: "pending",
    install_methods: ["manual"],
    risk_notes: null,
    ...overrides,
  };
}

describe("去重逻辑测试框架", () => {
  describe("id 唯一性", () => {
    it("相同 id 的两条记录应被检测为重复", () => {
      const a = makeSkill("github:owner/repo/skill-a", "skill-a");
      const b = makeSkill("github:owner/repo/skill-a", "skill-a-copy");

      // 框架：当去重函数实现后，替换为实际调用
      expect(a.id).toBe(b.id);
      // TODO: expect(dedupe([a, b])).toHaveLength(1);
    });

    it("不同 id 的记录不应被去重", () => {
      const a = makeSkill("github:owner/repo/skill-a", "skill-a");
      const b = makeSkill("github:owner/repo/skill-b", "skill-b");

      expect(a.id).not.toBe(b.id);
      // TODO: expect(dedupe([a, b])).toHaveLength(2);
    });
  });

  describe("slug 唯一性", () => {
    it("相同 slug 不同 id 的记录需要 slug 冲突处理", () => {
      const a = makeSkill("github:owner/repo-a/skill", "my-skill");
      const b = makeSkill("github:owner/repo-b/skill", "my-skill");

      expect(a.id).not.toBe(b.id);
      expect(a.slug).toBe(b.slug);
      // TODO: 去重函数应为冲突 slug 添加后缀
    });
  });

  describe("同一 Skill 多来源合并", () => {
    it("同一仓库路径的 GitHub 和 Awesome 索引来源应合并", () => {
      const githubSource = makeSkill(
        "github:owner/repo/my-skill",
        "my-skill",
        { source_kind: "author-repo" }
      );
      const awesomeSource = makeSkill(
        "github:owner/repo/my-skill",
        "my-skill",
        { source_kind: "awesome-index" }
      );

      expect(githubSource.id).toBe(awesomeSource.id);
      // TODO: 合并后应保留多个发现来源
    });
  });

  describe("marketplace 与 github 来源区分", () => {
    it("marketplace 和 github 来源的同名 Skill 不应自动合并", () => {
      const githubSkill = makeSkill(
        "github:owner/repo/my-skill",
        "my-skill"
      );
      const marketSkill = makeSkill(
        "marketplace:workbuddy/publisher/my-skill",
        "my-skill-wb"
      );

      expect(githubSkill.id).not.toBe(marketSkill.id);
      // marketplace 和 github 是不同分发渠道，即使名称相同也不应自动合并
    });
  });

  describe("Schema 层面的唯一性约束", () => {
    it("skillSchema 拒绝重复 secondary_categories", () => {
      const skill = makeSkill("github:a/b/c", "test", {
        secondary_categories: ["frontend", "frontend"],
      });
      const result = skillSchema.safeParse(skill);
      expect(result.success).toBe(false);
    });

    it("skillSchema 拒绝重复 tags", () => {
      const skill = makeSkill("github:a/b/c", "test", {
        tags: ["foo", "foo"],
      });
      const result = skillSchema.safeParse(skill);
      expect(result.success).toBe(false);
    });

    it("skillSchema 拒绝重复 compatible_agents", () => {
      const skill = makeSkill("github:a/b/c", "test", {
        compatible_agents: ["codex", "codex"],
      });
      const result = skillSchema.safeParse(skill);
      expect(result.success).toBe(false);
    });

    it("skillSchema 拒绝重复 languages", () => {
      const skill = makeSkill("github:a/b/c", "test", {
        languages: ["zh", "zh"],
      });
      const result = skillSchema.safeParse(skill);
      expect(result.success).toBe(false);
    });

    it("skillSchema 拒绝重复 install_methods", () => {
      const skill = makeSkill("github:a/b/c", "test", {
        install_methods: ["npm", "npm"],
      });
      const result = skillSchema.safeParse(skill);
      expect(result.success).toBe(false);
    });
  });
});
