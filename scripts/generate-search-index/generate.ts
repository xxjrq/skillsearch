/**
 * 搜索索引生成脚本
 *
 * 用法: npx tsx scripts/generate-search-index/generate.ts
 *
 * 功能:
 * - 从 data/skills/skills.json 生成精简搜索索引
 * - 输出到 public/search-index.json
 * - 包含: id, slug, name, summary_zh, primary_category, secondary_categories, tags, compatible_agents, github_stars, verification_status
 * - 移除冗余字段以减小体积
 */
import { join, dirname } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "../..");
const SKILLS_PATH = join(PROJECT_ROOT, "data/skills/skills.json");
const OUTPUT_PATH = join(PROJECT_ROOT, "public/search-index.json");

// ── 类型定义 ────────────────────────────────────────────────

interface Skill {
  id: string;
  slug: string;
  name: string;
  summary_zh: string;
  summary_en: string | null;
  primary_category: string;
  secondary_categories: string[];
  tags: string[];
  languages: string[];
  compatible_agents: string[];
  source_kind: string;
  source_url: string;
  repository_url: string | null;
  skill_path: string | null;
  publisher: string;
  official: boolean;
  license: string;
  github_stars: number | null;
  github_forks: number | null;
  github_updated_at: string | null;
  collected_at: string;
  verification_status: string;
  install_methods: string[];
  risk_notes: string | null;
}

interface SearchIndexEntry {
  id: string;
  slug: string;
  name: string;
  summary_zh: string;
  primary_category: string;
  secondary_categories: string[];
  tags: string[];
  compatible_agents: string[];
  github_stars: number | null;
  verification_status: string;
}

// ── 工具函数 ────────────────────────────────────────────────

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

// ── 主函数 ────────────────────────────────────────────────

async function main() {
  console.log("🔍 生成搜索索引\n");

  const skills: Skill[] = readJson(SKILLS_PATH);
  console.log(`📂 读取 ${skills.length} 个 Skill`);

  const index: SearchIndexEntry[] = skills.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    summary_zh: s.summary_zh,
    primary_category: s.primary_category,
    secondary_categories: s.secondary_categories,
    tags: s.tags,
    compatible_agents: s.compatible_agents,
    github_stars: s.github_stars,
    verification_status: s.verification_status,
  }));

  writeJson(OUTPUT_PATH, index);

  const sizeKB = (JSON.stringify(index).length / 1024).toFixed(1);
  console.log(`✅ 生成 ${index.length} 条索引记录`);
  console.log(`📦 索引大小: ${sizeKB} KB`);
  console.log(`💾 已保存到 ${OUTPUT_PATH}`);
}

main().catch(console.error);
