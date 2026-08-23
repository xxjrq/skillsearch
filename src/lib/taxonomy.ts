import categoriesJson from "../../data/taxonomy/categories.json";
import agentsJson from "../../data/taxonomy/agents.json";
import type { Agent, PrimaryCategory } from "@/lib/types";

/** 20 个一级分类（来自 data/taxonomy/categories.json，构建期内联） */
export const categories = categoriesJson as PrimaryCategory[];

/** 8 个 Agent 平台（来自 data/taxonomy/agents.json） */
export const agents = agentsJson as Agent[];

const categoryMap = new Map(categories.map((c) => [c.slug, c]));
const agentMap = new Map(agents.map((a) => [a.slug, a]));

export function getCategory(slug: string): PrimaryCategory | undefined {
  return categoryMap.get(slug as PrimaryCategory["slug"]);
}

export function getAgent(slug: string): Agent | undefined {
  return agentMap.get(slug as Agent["slug"]);
}

/** 分类中文名，找不到时回退为 slug */
export function categoryName(slug: string): string {
  return getCategory(slug)?.name_zh ?? slug;
}

/** Agent 中文名，找不到时回退为 slug */
export function agentName(slug: string): string {
  return getAgent(slug)?.name_zh ?? slug;
}
