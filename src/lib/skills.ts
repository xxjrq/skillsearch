import skillsJson from "../../data/skills/skills.json";
import { mockSkills } from "@/data/mock-skills";
import type { Skill } from "@/lib/types";
import { skillSchema } from "@/lib/schemas/skill";

/**
 * 统一数据加载层。
 *
 * 优先使用数据管线产物 `data/skills/skills.json`（由 generate:catalog 生成）。
 * 文件为空数组或字段校验失败时回退到 `src/data/mock-skills.ts`，
 * 保证前端在没有管线产物时也能正常开发和构建。
 *
 * 注意：skills.json 通过静态 import 内联进 bundle，
 * 数据更新后需要重新构建（`npm run build`）。
 */

function loadPipelineSkills(): Skill[] | null {
  if (!Array.isArray(skillsJson) || skillsJson.length === 0) return null;
  const parsed: Skill[] = [];
  for (const item of skillsJson) {
    const result = skillSchema.safeParse(item);
    if (!result.success) {
      // 任一条目不合法则整体回退 mock，避免一半真实一半模拟的混合状态
      return null;
    }
    parsed.push(result.data);
  }
  return parsed;
}

const pipelineSkills = loadPipelineSkills();

/** 当前生效的全量 Skill 列表（管线产物优先，否则 mock） */
export const allSkills: Skill[] = pipelineSkills ?? mockSkills;

/** 当前数据来源标识，便于调试与页脚展示 */
export const skillsSource: "pipeline" | "mock" = pipelineSkills
  ? "pipeline"
  : "mock";

const bySlug = new Map(allSkills.map((s) => [s.slug, s]));

/** 按 slug 查找单个 Skill */
export function getSkillBySlug(slug: string): Skill | undefined {
  return bySlug.get(slug);
}

/** 按一级分类 slug 筛选 */
export function getSkillsByCategory(category: string): Skill[] {
  return allSkills.filter((s) => s.primary_category === category);
}

/** 按 Agent 平台 slug 筛选 */
export function getSkillsByAgent(agent: string): Skill[] {
  return allSkills.filter((s) =>
    (s.compatible_agents as readonly string[]).includes(agent),
  );
}

/** 按一级分类统计数量（分类网格实时数量） */
export function countByCategorySlug(slug: string): number {
  return allSkills.reduce(
    (n, s) => (s.primary_category === slug ? n + 1 : n),
    0,
  );
}
