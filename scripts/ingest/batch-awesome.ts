/**
 * 从 Awesome 列表批量采集仓库
 *
 * 用法: npx tsx scripts/ingest/batch-awesome.ts <state-file> [--max <n>]
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readJson } from "./utils.js";
import { ingestRepo } from "./github-repo.js";

const PROJECT_ROOT = join(__dirname, "../..");
const STATE_DIR = join(PROJECT_ROOT, "data/sources/.state");

async function main() {
  const args = process.argv.slice(2);
  const stateFile = args[0];
  const maxIdx = args.indexOf("--max");
  const maxRepos = maxIdx !== -1 ? parseInt(args[maxIdx + 1], 10) : 30;

  if (!stateFile) {
    console.error("用法: npx tsx scripts/ingest/batch-awesome.ts <state-file> [--max <n>]");
    console.error("  state-file: composio-awesome-claude-skills 或 xiaolai-antigravity-awesome-skills");
    process.exit(1);
  }

  const filePath = join(STATE_DIR, `${stateFile}-repos.json`);
  if (!existsSync(filePath)) {
    console.error(`❌ 状态文件不存在: ${filePath}`);
    process.exit(1);
  }

  const data = readJson<{ repos: string[] }>(filePath);
  const repos = data.repos.slice(0, maxRepos);

  console.log(`🚀 从 ${stateFile} 批量采集 ${repos.length} 个仓库\n`);

  let totalSkills = 0;
  let successCount = 0;

  for (let i = 0; i < repos.length; i++) {
    const repo = repos[i];
    console.log(`[${i + 1}/${repos.length}] ${repo}`);

    try {
      const skills = await ingestRepo(repo, stateFile);
      if (skills.length > 0) {
        totalSkills += skills.length;
        successCount++;
      }
    } catch (err) {
      console.error(`   ❌ 失败:`, err instanceof Error ? err.message : err);
    }
  }

  console.log(`\n📊 完成: ${successCount} 个仓库, ${totalSkills} 个 Skill`);
}

main().catch(console.error);
