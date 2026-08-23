/**
 * 从 Awesome 列表解析 Skill 链接并回溯原始仓库
 *
 * 用法: npx tsx scripts/ingest/awesome-list.ts <owner/repo> [--source-id <id>]
 *
 * 功能:
 * - 获取 Awesome 列表的 README 内容
 * - 解析 Markdown 中的 GitHub 链接
 * - 回溯到原始仓库
 * - 输出候选仓库列表
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { ghApi, ensureDir, writeJson, readJson } from "./utils.js";

const PROJECT_ROOT = join(__dirname, "../..");
const RAW_DIR = join(PROJECT_ROOT, "data/sources/raw");
const STATE_DIR = join(PROJECT_ROOT, "data/sources/.state");

interface GhContentResponse {
  content: string;
  encoding: string;
}

interface ParsedLink {
  name: string;
  url: string;
  description: string;
  repo: string | null; // owner/repo 格式
}

/** 从 Markdown 文本中解析 GitHub 链接 */
function parseMarkdownLinks(markdown: string): ParsedLink[] {
  const links: ParsedLink[] = [];
  const seen = new Set<string>();

  // 匹配 Markdown 链接: [name](url) 或 [name](url) - description
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/github\.com\/[^)]+)\)(?:\s*[-–—]\s*(.+))?/g;
  let match;

  while ((match = linkRegex.exec(markdown)) !== null) {
    const name = match[1].trim();
    const url = match[2].trim();
    const description = (match[3] || "").trim();

    // 提取 owner/repo
    const repoMatch = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git|\/|$)/);
    const repo = repoMatch ? repoMatch[1] : null;

    // 跳过非仓库链接
    if (url.includes("/topics/") || url.includes("/search") || url.includes("/sponsors")) {
      continue;
    }

    // 去重
    const key = repo || url;
    if (seen.has(key)) continue;
    seen.add(key);

    links.push({ name, url, description, repo });
  }

  return links;
}

/** 获取仓库 README */
async function fetchReadme(repo: string): Promise<string> {
  const data = (await ghApi(`repos/${repo}/readme`)) as GhContentResponse;
  if (data.encoding === "base64") {
    return Buffer.from(data.content, "base64").toString("utf-8");
  }
  return data.content;
}

/** 主函数 */
async function main() {
  const args = process.argv.slice(2);
  const repo = args[0];
  const sourceIdIdx = args.indexOf("--source-id");
  const sourceId =
    sourceIdIdx !== -1 ? args[sourceIdIdx + 1] : repo.replace(/\//g, "-");

  if (!repo) {
    console.error("用法: npx tsx scripts/ingest/awesome-list.ts <owner/repo> [--source-id <id>]");
    process.exit(1);
  }

  console.log(`📋 解析 Awesome 列表: ${repo}\n`);

  // 1. 获取 README
  console.log("  📄 获取 README...");
  const readme = await fetchReadme(repo);

  // 2. 解析链接
  console.log("  🔗 解析链接...");
  const links = parseMarkdownLinks(readme);
  console.log(`     发现 ${links.length} 个 GitHub 链接`);

  // 3. 过滤出仓库链接
  const repoLinks = links.filter((l) => l.repo !== null);
  console.log(`     其中 ${repoLinks.length} 个是仓库链接`);

  // 4. 保存解析结果
  ensureDir(RAW_DIR);
  const outputFile = join(RAW_DIR, `${sourceId}-links.json`);
  writeJson(outputFile, {
    source_repo: repo,
    parsed_at: new Date().toISOString(),
    total_links: links.length,
    repo_links: repoLinks.length,
    links: repoLinks,
  });
  console.log(`\n💾 已保存到 ${outputFile}`);

  // 5. 保存候选仓库列表
  const repos = repoLinks.map((l) => l.repo!);
  ensureDir(STATE_DIR);
  const stateFile = join(STATE_DIR, `${sourceId}-repos.json`);
  writeJson(stateFile, {
    source_id: sourceId,
    discovered_at: new Date().toISOString(),
    total: repos.length,
    repos,
  });
  console.log(`📦 候选仓库列表已保存到 ${stateFile}`);
}

main().catch(console.error);
