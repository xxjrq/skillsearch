/**
 * SkillSearch 前端视图类型。
 * 数据字段与 src/lib/schemas/skill.ts（数据管线官方 schema）对齐；
 * 这里只保留前端渲染所需的子集与派生类型。
 */
import type {
  Agent,
  PrimaryCategory,
  Skill as SchemaSkill,
} from "@/lib/schemas/skill";

export type { Agent, PrimaryCategory };

/** 前端使用的 Skill 记录 = 官方 schema 原样字段 */
export type Skill = SchemaSkill;

export type AgentSlug = Skill["compatible_agents"][number];
export type VerificationStatus = Skill["verification_status"];
export type PrimaryCategorySlug = Skill["primary_category"];

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  official: "官方",
  verified: "已人工核验",
  "metadata-complete": "元数据完整",
  community: "社区收录",
  pending: "待核验",
  incomplete: "信息不全",
  unmaintained: "停止维护",
};

export const SOURCE_KIND_LABELS: Record<Skill["source_kind"], string> = {
  "official-repo": "官方仓库",
  "author-repo": "作者仓库",
  "awesome-index": "Awesome 索引",
  marketplace: "插件市场",
  "manual-submission": "人工提交",
};
