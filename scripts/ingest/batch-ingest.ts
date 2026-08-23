/**
 * 批量采集脚本 — 从发现的仓库列表批量采集 Skill
 *
 * 用法: npx tsx scripts/ingest/batch-ingest.ts [--max <n>] [--source-id <id>]
 *
 * 功能:
 * - 读取发现的仓库列表
 * - 批量采集每个仓库的 Skill
 * - 支持断点续传
 * - 限速控制
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readJson, writeJson, ensureDir } from "./utils.js";
import { ingestRepo } from "./github-repo.js";
import type { RawSkill } from "./types.js";

const PROJECT_ROOT = join(__dirname, "../..");
const STATE_DIR = join(PROJECT_ROOT, "data/sources/.state");
const RAW_DIR = join(PROJECT_ROOT, "data/sources/raw");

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

/** 主函数 */
async function main() {
  const args = process.argv.slice(2);
  const maxIdx = args.indexOf("--max");
  const maxRepos = maxIdx !== -1 ? parseInt(args[maxIdx + 1], 10) : 50;
  const sourceIdIdx = args.indexOf("--source-id");
  const sourceId = sourceIdIdx !== -1 ? args[sourceIdIdx + 1] : "github-search-discovery";

  console.log(`🚀 批量采集 (最多 ${maxRepos} 个仓库, source: ${sourceId})\n`);

  // 读取发现的仓库列表
  const discoveredFile = join(RAW_DIR, "github-search-discovery.json");
  if (!existsSync(discoveredFile)) {
    console.error("❌ 未发现仓库列表，请先运行 github-search.ts");
    process.exit(1);
  }

  const discovered = readJson<DiscoveredRepo[]>(discoveredFile);
  console.log(`📂 共 ${discovered.length} 个候选仓库`);

  // 按 stars 排序，优先采集高星仓库
  discovered.sort((a, b) => b.stars - a.stars);

  // 限制数量
  const toProcess = discovered.slice(0, maxRepos);
  console.log(`📦 本次采集 ${toProcess.length} 个仓库\n`);

  let totalSkills = 0;
  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const repo = toProcess[i];
    console.log(`[${i + 1}/${toProcess.length}] ${repo.full_name} (⭐ ${repo.stars})`);

    try {
      const skills = await ingestRepo(repo.full_name, sourceId);
      if (skills.length > 0) {
        totalSkills += skills.length;
        successCount++;
      } else {
        skipCount++;
      }
    } catch (err) {
      errorCount++;
      console.error(`   ❌ 失败:`, err instanceof Error ? err.message : err);
    }
  }

  console.log("\n📊 批量采集完成:");
  console.log(`   成功: ${successCount} 个仓库`);
  console.log(`   跳过: ${skipCount} 个仓库（无 Skill）`);
  console.log(`   失败: ${errorCount} 个仓库`);
  console.log(`   总 Skill 数: ${totalSkills}`);
}

main().catch(console.error);
