import { describe, it, expect } from "vitest";
import {
  skillSchema,
  PRIMARY_CATEGORY_SLUGS,
  AGENT_SLUGS,
  SOURCE_KINDS,
  VERIFICATION_STATUSES,
  INSTALL_METHODS,
} from "../src/lib/schemas/skill.js";

/** 构造一条合法的 Skill 数据 */
function validSkill(overrides: Record<string, unknown> = {}) {
  return {
    id: "github:anthropics/skills/pdf-tools",
    slug: "pdf-tools",
    name: "PDF Tools",
    summary_zh: "PDF 文档处理和转换工具集",
    summary_en: "PDF document processing and conversion toolkit",
    primary_category: "documents-office",
    secondary_categories: ["pdf"],
    tags: ["文档", "PDF"],
    languages: ["zh", "en"],
    compatible_agents: ["claude-code", "universal"],
    source_kind: "official-repo",
    source_url: "https://github.com/anthropics/skills",
    repository_url: "https://github.com/anthropics/skills",
    skill_path: "pdf-tools",
    publisher: "anthropics",
    official: true,
    license: "MIT",
    github_stars: 171074,
    github_forks: 5000,
    github_updated_at: "2026-08-20T00:00:00Z",
    collected_at: "2026-08-23T00:00:00Z",
    verification_status: "official",
    install_methods: ["git-clone", "manual"],
    risk_notes: null,
    ...overrides,
  };
}

describe("skillSchema", () => {
  it("接受合法的完整 Skill 数据", () => {
    const result = skillSchema.safeParse(validSkill());
    expect(result.success).toBe(true);
  });

  it("接受 summary_en 为 null", () => {
    const result = skillSchema.safeParse(validSkill({ summary_en: null }));
    expect(result.success).toBe(true);
  });

  it("接受 repository_url 为 null", () => {
    const result = skillSchema.safeParse(
      validSkill({
        id: "marketplace:workbuddy/acme/my-skill",
        repository_url: null,
        skill_path: null,
        github_stars: null,
        github_forks: null,
        github_updated_at: null,
      })
    );
    expect(result.success).toBe(true);
  });

  it("接受 github_stars 为 null（未知）", () => {
    const result = skillSchema.safeParse(validSkill({ github_stars: null }));
    expect(result.success).toBe(true);
  });

  it("接受 github_stars 为 0（有仓库但确实 0 Star）", () => {
    const result = skillSchema.safeParse(validSkill({ github_stars: 0 }));
    expect(result.success).toBe(true);
  });

  it("拒绝空 id", () => {
    const result = skillSchema.safeParse(validSkill({ id: "" }));
    expect(result.success).toBe(false);
  });

  it("拒绝非法 id 格式", () => {
    const badIds = [
      "not-a-valid-id",
      "github:only-owner",
      "github:",
      "marketplace:",
      "GITHUB:owner/repo/path",
    ];
    for (const id of badIds) {
      const result = skillSchema.safeParse(validSkill({ id }));
      expect(result.success).toBe(false);
    }
  });

  it("接受 github: 前缀的合法 id", () => {
    const result = skillSchema.safeParse(
      validSkill({ id: "github:owner/repo/some/path" })
    );
    expect(result.success).toBe(true);
  });

  it("接受 marketplace: 前缀的合法 id", () => {
    const result = skillSchema.safeParse(
      validSkill({ id: "marketplace:workbuddy/publisher/my-skill" })
    );
    expect(result.success).toBe(true);
  });

  it("拒绝非法 slug 格式", () => {
    const badSlugs = ["Has-Upper", "has_underscore", "-leading", "trailing-", ""];
    for (const slug of badSlugs) {
      const result = skillSchema.safeParse(validSkill({ slug }));
      expect(result.success).toBe(false);
    }
  });

  it("拒绝空 name", () => {
    const result = skillSchema.safeParse(validSkill({ name: "" }));
    expect(result.success).toBe(false);
  });

  it("拒绝空 summary_zh", () => {
    const result = skillSchema.safeParse(validSkill({ summary_zh: "" }));
    expect(result.success).toBe(false);
  });

  it("拒绝非法 primary_category", () => {
    const result = skillSchema.safeParse(
      validSkill({ primary_category: "not-a-category" })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝空 secondary_categories 数组", () => {
    const result = skillSchema.safeParse(
      validSkill({ secondary_categories: [] })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝少于 2 个 tags", () => {
    const result = skillSchema.safeParse(validSkill({ tags: ["only-one"] }));
    expect(result.success).toBe(false);
  });

  it("拒绝重复 tags", () => {
    const result = skillSchema.safeParse(
      validSkill({ tags: ["foo", "foo"] })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝空 languages 数组", () => {
    const result = skillSchema.safeParse(validSkill({ languages: [] }));
    expect(result.success).toBe(false);
  });

  it("拒绝非法 language", () => {
    const result = skillSchema.safeParse(validSkill({ languages: ["fr"] }));
    expect(result.success).toBe(false);
  });

  it("拒绝空 compatible_agents 数组", () => {
    const result = skillSchema.safeParse(
      validSkill({ compatible_agents: [] })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝非法 agent slug", () => {
    const result = skillSchema.safeParse(
      validSkill({ compatible_agents: ["not-an-agent"] })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝非法 source_kind", () => {
    const result = skillSchema.safeParse(
      validSkill({ source_kind: "unknown-source" })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝非法 source_url", () => {
    const result = skillSchema.safeParse(
      validSkill({ source_url: "not-a-url" })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝非法 verification_status", () => {
    const result = skillSchema.safeParse(
      validSkill({ verification_status: "maybe" })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝空 install_methods 数组", () => {
    const result = skillSchema.safeParse(
      validSkill({ install_methods: [] })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝负数 github_stars", () => {
    const result = skillSchema.safeParse(
      validSkill({ github_stars: -1 })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝额外字段（strict mode）", () => {
    const result = skillSchema.safeParse(
      validSkill({ extra_field: "should fail" })
    );
    expect(result.success).toBe(false);
  });

  it("拒绝缺少必填字段", () => {
    const { id, ...noId } = validSkill();
    const result = skillSchema.safeParse(noId);
    expect(result.success).toBe(false);
  });
});

describe("枚举常量", () => {
  it("一级分类恰好 20 个", () => {
    expect(PRIMARY_CATEGORY_SLUGS).toHaveLength(20);
  });

  it("Agent 平台恰好 8 个", () => {
    expect(AGENT_SLUGS).toHaveLength(8);
  });

  it("来源类型恰好 5 个", () => {
    expect(SOURCE_KINDS).toHaveLength(5);
  });

  it("核验状态恰好 6 个", () => {
    expect(VERIFICATION_STATUSES).toHaveLength(6);
  });

  it("安装方式恰好 6 个", () => {
    expect(INSTALL_METHODS).toHaveLength(6);
  });
});
