/**
 * 通过 GitHub Search API 发现 Skill 仓库
 *
 * 用法: npx tsx scripts/ingest/github-search.ts
 *
 * 搜索策略:
 * - topic:agent-skill
 * - topic:claude-skill
 * - filename:SKILL.md
 * - filename:SKILL.md agent
 * - "SKILL.md" in:readme
 *
 * 过滤不相关结果，输出候选仓库列表
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { ghApi, ensureDir, writeJson, readJson } from "./utils.js";

const PROJECT_ROOT = join(__dirname, "../..");
const RAW_DIR = join(PROJECT_ROOT, "data/sources/raw");
const STATE_DIR = join(PROJECT_ROOT, "data/sources/.state");

interface GhSearchItem {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  language: string | null;
  topics: string[];
}

interface GhSearchResponse {
  total_count: number;
  incomplete_results: boolean;
  items: GhSearchItem[];
}

interface DiscoveredRepo {
  full_name: string;
  html_url: string;
  description: string | null;
  stars: number;
  forks: number;
  updated_at: string;
  topics: string[];
  discovered_via: string;
  discovered_at: string;
}

/** 不相关仓库过滤规则 */
const EXCLUDE_PATTERNS = [
  /^(?:awesome|list|curated)/i, // awesome 列表本身
  /\.github$/, // 配置仓库
  /^(?:docs?|documentation|wiki)$/i, // 纯文档
  /^(?:test|demo|example|sample|template|boilerplate)/i, // 测试/示例
  /^(?:tutorial|course|learn|workshop)/i, // 教程
];

const EXCLUDE_TOPICS = new Set([
  "awesome",
  "awesome-list",
  "list",
  "curated",
  "tutorial",
  "course",
  "workshop",
]);

/** 检查仓库是否相关 */
function isRelevant(repo: GhSearchItem): boolean {
  const name = repo.full_name.split("/")[1] || "";

  // 排除不相关模式
  for (const pattern of EXCLUDE_PATTERNS) {
    if (pattern.test(name)) return false;
  }

  // 排除不相关 topic
  const repoTopics = new Set(repo.topics.map((t) => t.toLowerCase()));
  for (const topic of EXCLUDE_TOPICS) {
    if (repoTopics.has(topic)) return false;
  }

  // 至少要有一些 stars 或描述
  if (repo.stargazers_count === 0 && !repo.description) return false;

  return true;
}

/** 执行搜索 */
async function searchRepos(
  query: string,
  maxResults: number = 100
): Promise<DiscoveredRepo[]> {
  console.log(`  🔍 搜索: ${query}`);
  const results: DiscoveredRepo[] = [];
  let page = 1;
  const perPage = Math.min(maxResults, 100);

  while (results.length < maxResults) {
    const encoded = encodeURIComponent(query);
    const endpoint = `search/repositories?q=${encoded}&sort=stars&order=desc&per_page=${perPage}&page=${page}`;

    try {
      const data = (await ghApi(endpoint)) as GhSearchResponse;
      console.log(
        `     第 ${page} 页: ${data.items.length} 个结果 (总计 ${data.total_count})`
      );

      if (data.items.length === 0) break;

      for (const item of data.items) {
        if (isRelevant(item)) {
          results.push({
            full_name: item.full_name,
            html_url: item.html_url,
            description: item.description,
            stars: item.stargazers_count,
            forks: item.forks_count,
            updated_at: item.updated_at,
            topics: item.topics,
            discovered_via: query,
            discovered_at: new Date().toISOString(),
          });
        }
      }

      if (data.items.length < perPage) break;
      page++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`     ❌ 搜索失败: ${msg}`);
      break;
    }
  }

  console.log(`     ✅ 过滤后保留 ${results.length} 个仓库`);
  return results;
}

/** 主函数 */
async function main() {
  console.log("🔎 GitHub Search 发现 Skill 仓库\n");

  const queries = [
    "topic:agent-skill",
    "topic:claude-skill",
    "topic:agent-skills",
    "topic:claude-skills",
    "filename:SKILL.md",
    "filename:SKILL.md agent",
    "filename:SKILL.md claude",
    "SKILL.md in:readme",
    "agent skill in:name",
    "claude skill in:name",
  ];

  const allRepos = new Map<string, DiscoveredRepo>();

  for (const query of queries) {
    try {
      const repos = await searchRepos(query, 50);
      for (const repo of repos) {
        if (!allRepos.has(repo.full_name)) {
          allRepos.set(repo.full_name, repo);
        }
      }
    } catch (err) {
      console.error(`  ❌ 查询 "${query}" 失败:`, err);
    }
  }

  const discovered = Array.from(allRepos.values());
  console.log(`\n📊 共发现 ${discovered.length} 个候选仓库`);

  // 保存结果
  ensureDir(RAW_DIR);
  const outputFile = join(RAW_DIR, "github-search-discovery.json");
  writeJson(outputFile, discovered);
  console.log(`💾 已保存到 ${outputFile}`);

  // 保存到状态文件供后续采集使用
  ensureDir(STATE_DIR);
  const repoList = discovered.map((r) => r.full_name);
  writeJson(join(STATE_DIR, "discovered-repos.json"), {
    discovered_at: new Date().toISOString(),
    total: repoList.length,
    repos: repoList,
  });
}

main().catch(console.error);
