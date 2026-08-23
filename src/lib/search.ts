import { Document, Charset } from "flexsearch";
import type { Skill } from "@/lib/types";
import { agentName, categoryName } from "@/lib/taxonomy";

/**
 * 浏览器端 FlexSearch 搜索索引。
 *
 * - 中文使用内置 CJK 编码器（按单字切分），英文走默认 normalize + forward 分词，
 *   因此「字幕」「pdf」「playwr」这类中英文混合查询都能命中。
 * - 多字段按权重排序：name > summary_zh > tags > 其他描述性字段。
 * - 索引在模块首次访问时同步构建；1000 条数据构建与单次查询均在毫秒级，
 *   满足 < 200ms 的响应要求。
 */

/** 参与索引的文档形状（数组字段 join 成字符串，便于统一编码） */
interface SearchDoc {
  [key: string]: string;
  id: string;
  name: string;
  summary_zh: string;
  summary_en: string;
  primary_category: string;
  secondary_categories: string;
  tags: string;
  compatible_agents: string;
  publisher: string;
  repository_url: string;
}

function toDoc(skill: Skill): SearchDoc {
  return {
    id: skill.slug,
    name: skill.name,
    summary_zh: skill.summary_zh,
    summary_en: skill.summary_en ?? "",
    // 分类同时索引 slug 与中文名，「编程」和「programming」都能搜到
    primary_category: `${skill.primary_category} ${categoryName(skill.primary_category)}`,
    secondary_categories: skill.secondary_categories.join(" "),
    tags: skill.tags.join(" "),
    compatible_agents: skill.compatible_agents
      .map((a) => `${a} ${agentName(a)}`)
      .join(" "),
    publisher: skill.publisher,
    repository_url: skill.repository_url ?? "",
  };
}

function createIndex() {
  return new Document<SearchDoc>({
    document: {
      id: "id",
      // 0.8 不支持字段 weight；字段声明顺序即相关度优先级（前面的字段命中排前）
      index: [
        "name",
        "summary_zh",
        "summary_en",
        "tags",
        "primary_category",
        "secondary_categories",
        "compatible_agents",
        "publisher",
        "repository_url",
      ],
    },
    encoder: Charset.CJK,
    tokenize: "forward",
    cache: 100,
  });
}

let index: Document<SearchDoc> | null = null;
let indexedSkills: Skill[] = [];

/** 惰性构建（或重建）搜索索引 */
export function ensureSearchIndex(skills: Skill[]): Document<SearchDoc> {
  if (index && indexedSkills === skills) return index;
  index = createIndex();
  for (const skill of skills) {
    index.add(toDoc(skill));
  }
  indexedSkills = skills;
  return index;
}

/**
 * 执行搜索，返回按相关度排序的 slug 列表。
 * 查询为空时返回空数组（调用方应回退到完整列表）。
 */
export function searchSkills(skills: Skill[], query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  const idx = ensureSearchIndex(skills);
  const results = idx.search(q, { merge: true, limit: 100 });
  return results.map((r) => String(r.id));
}

/** 搜索建议：返回前 limit 个匹配的 Skill（按相关度） */
export function suggestSkills(
  skills: Skill[],
  query: string,
  limit = 5,
): Skill[] {
  const slugs = searchSkills(skills, query).slice(0, limit);
  const bySlug = new Map(skills.map((s) => [s.slug, s]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((s): s is Skill => s !== undefined);
}
