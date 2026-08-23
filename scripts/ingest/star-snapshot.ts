/**
 * Star 快照脚本 — 每日保存轻量快照
 *
 * 用法: npx tsx scripts/ingest/star-snapshot.ts
 *
 * 功能:
 * - 读取已去重的 Skill 列表
 * - 批量获取最新 stars/forks 数据
 * - 保存快照到 data/snapshots/YYYY-MM-DD.json
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { ghApi, ensureDir, readJson, writeJson } from "./utils.js";
import type { NormalizedSkill } from "./types.js";

const PROJECT_ROOT = join(__dirname, "../..");
const SKILLS_FILE = join(PROJECT_ROOT, "data/skills/deduped.json");
const SNAPSHOT_DIR = join(PROJECT_ROOT, "data/snapshots");

interface GhRepoResponse {
  stargazers_count: number;
  forks_count: number;
}

interface SnapshotEntry {
  id: string;
  repo_stars: number;
  repo_forks: number;
  captured_at: string;
}

interface Snapshot {
  date: string;
  skills: SnapshotEntry[];
}

/** 主函数 */
async function main() {
  const today = new Date().toISOString().split("T")[0];
  console.log(`📸 创建 Star 快照: ${today}\n`);

  if (!existsSync(SKILLS_FILE)) {
    console.error("❌ 去重数据不存在:", SKILLS_FILE);
    console.error("   请先运行: npx tsx scripts/dedupe/dedupe.ts");
    process.exit(1);
  }

  const skills = readJson<NormalizedSkill[]>(SKILLS_FILE);
  console.log(`📂 共 ${skills.length} 个 Skill 需要快照`);

  // 按仓库去重（同一仓库只查一次）
  const repoMap = new Map<string, string[]>(); // repo -> skill ids
  for (const skill of skills) {
    const match = skill.repository_url.match(/github\.com\/([^/]+\/[^/]+)/);
    if (!match) continue;
    const repo = match[1].replace(/\.git$/, "");
    if (!repoMap.has(repo)) {
      repoMap.set(repo, []);
    }
    repoMap.get(repo)!.push(skill.id);
  }

  console.log(`📦 涉及 ${repoMap.size} 个仓库\n`);

  const entries: SnapshotEntry[] = [];
  let fetched = 0;
  let errors = 0;

  for (const [repo, skillIds] of repoMap) {
    try {
      const data = (await ghApi(`repos/${repo}`)) as GhRepoResponse;
      const now = new Date().toISOString();

      for (const id of skillIds) {
        entries.push({
          id,
          repo_stars: data.stargazers_count,
          repo_forks: data.forks_count,
          captured_at: now,
        });
      }

      fetched++;
      if (fetched % 10 === 0) {
        console.log(`   进度: ${fetched}/${repoMap.size} 个仓库`);
      }
    } catch (err) {
      errors++;
      console.warn(`   ⚠️  ${repo} 获取失败`);
    }
  }

  // 保存快照
  const snapshot: Snapshot = { date: today, skills: entries };
  ensureDir(SNAPSHOT_DIR);
  const outputFile = join(SNAPSHOT_DIR, `${today}.json`);
  writeJson(outputFile, snapshot);

  console.log(`\n✅ 快照完成:`);
  console.log(`   仓库: ${fetched}/${repoMap.size} 成功, ${errors} 失败`);
  console.log(`   Skill 条目: ${entries.length}`);
  console.log(`   保存到: ${outputFile}`);
}

main().catch(console.error);
