/**
 * 去重脚本 — 多级去重策略
 *
 * 用法: npx tsx scripts/dedupe/dedupe.ts
 *
 * 去重策略:
 * - 一级去重：相同 repository_url + skill_path 合并
 * - 二级去重：相同名称 + 相似描述（编辑距离 < 阈值）合并
 * - 三级去重：同一作者/组织下的同名 Skill 合并
 * - 保留多个发现来源
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readJson, writeJson, ensureDir } from "../ingest/utils.js";
import type { NormalizedSkill } from "../ingest/types.js";

const PROJECT_ROOT = join(__dirname, "../..");
const INPUT_FILE = join(PROJECT_ROOT, "data/skills/normalized.json");
const OUTPUT_DIR = join(PROJECT_ROOT, "data/skills");

/** 编辑距离（Levenshtein Distance） */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }

  return dp[m][n];
}

/** 计算相似度（0-1，1 为完全相同） */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  const dist = levenshtein(a.toLowerCase(), b.toLowerCase());
  return 1 - dist / maxLen;
}

/** 从仓库 URL 提取 owner */
function extractOwner(repoUrl: string | undefined | null): string {
  if (!repoUrl) return "";
  const match = repoUrl.match(/github\.com\/([^/]+)\//);
  return match ? match[1].toLowerCase() : "";
}

/** 从仓库 URL 提取 owner/repo */
function extractRepo(repoUrl: string | undefined | null): string {
  if (!repoUrl) return "";
  const match = repoUrl.match(/github\.com\/([^/]+\/[^/]+)/);
  return match ? match[1].replace(/\.git$/, "") : "";
}

/** 去重后的 Skill（合并多个来源） */
interface DedupedSkill extends NormalizedSkill {
  /** 所有发现来源 */
  all_source_ids: string[];
  /** 合并的重复记录数 */
  merged_count: number;
}

/** 主函数 */
async function main() {
  console.log("🔍 执行去重\n");

  if (!existsSync(INPUT_FILE)) {
    console.error("❌ 标准化数据不存在:", INPUT_FILE);
    console.error("   请先运行: npx tsx scripts/normalize/normalize.ts");
    process.exit(1);
  }

  const skills = readJson<NormalizedSkill[]>(INPUT_FILE);
  console.log(`📂 输入: ${skills.length} 条记录`);

  // ========== 一级去重：相同 repository_url + skill_path ==========
  console.log("\n📌 一级去重: repository_url + skill_path");
  const level1Map = new Map<string, DedupedSkill>();

  for (const skill of skills) {
    const key = `${skill.repository_url}#${skill.skill_path}`;
    if (level1Map.has(key)) {
      const existing = level1Map.get(key)!;
      if (!existing.all_source_ids.includes(skill.source_id)) {
        existing.all_source_ids.push(skill.source_id);
      }
      existing.merged_count++;
      // 保留 stars 最高的记录
      if (skill.repo_stars > existing.repo_stars) {
        const sources = existing.all_source_ids;
        const count = existing.merged_count;
        Object.assign(existing, skill);
        existing.all_source_ids = sources;
        existing.merged_count = count;
      }
    } else {
      level1Map.set(key, {
        ...skill,
        all_source_ids: [skill.source_id],
        merged_count: 1,
      });
    }
  }

  const level1 = Array.from(level1Map.values());
  console.log(`   ${skills.length} → ${level1.length} (去除 ${skills.length - level1.length} 条)`);

  // ========== 二级去重：相同名称 + 相似描述 ==========
  console.log("\n📌 二级去重: 相同名称 + 相似描述 (阈值 0.85)");
  const SIMILARITY_THRESHOLD = 0.85;
  const level2Map = new Map<string, DedupedSkill[]>();

  // 按名称分组
  for (const skill of level1) {
    const nameKey = (skill.name || "unknown").toLowerCase().trim();
    if (!level2Map.has(nameKey)) {
      level2Map.set(nameKey, []);
    }
    level2Map.get(nameKey)!.push(skill);
  }

  const level2: DedupedSkill[] = [];
  for (const [name, group] of level2Map) {
    if (group.length === 1) {
      level2.push(group[0]);
      continue;
    }

    // 在组内进一步按描述相似度合并
    const merged: DedupedSkill[] = [];
    for (const skill of group) {
      let found = false;
      for (const existing of merged) {
        const desc1 = skill.description || "";
        const desc2 = existing.description || "";
        const sim = similarity(desc1, desc2);
        if (sim >= SIMILARITY_THRESHOLD) {
          // 合并
          for (const src of skill.all_source_ids) {
            if (!existing.all_source_ids.includes(src)) {
              existing.all_source_ids.push(src);
            }
          }
          existing.merged_count += skill.merged_count;
          if (skill.repo_stars > existing.repo_stars) {
            const sources = existing.all_source_ids;
            const count = existing.merged_count;
            Object.assign(existing, skill);
            existing.all_source_ids = sources;
            existing.merged_count = count;
          }
          found = true;
          break;
        }
      }
      if (!found) {
        merged.push(skill);
      }
    }
    level2.push(...merged);
  }

  console.log(`   ${level1.length} → ${level2.length} (去除 ${level1.length - level2.length} 条)`);

  // ========== 三级去重：同一作者/组织下的同名 Skill ==========
  console.log("\n📌 三级去重: 同一作者/组织下的同名 Skill");
  const level3Map = new Map<string, DedupedSkill>();

  for (const skill of level2) {
    const owner = extractOwner(skill.repository_url);
    const name = (skill.name || "unknown").toLowerCase().trim();
    const key = `${owner}#${name}`;

    if (level3Map.has(key)) {
      const existing = level3Map.get(key)!;
      for (const src of skill.all_source_ids) {
        if (!existing.all_source_ids.includes(src)) {
          existing.all_source_ids.push(src);
        }
      }
      existing.merged_count += skill.merged_count;
      if (skill.repo_stars > existing.repo_stars) {
        const sources = existing.all_source_ids;
        const count = existing.merged_count;
        Object.assign(existing, skill);
        existing.all_source_ids = sources;
        existing.merged_count = count;
      }
    } else {
      level3Map.set(key, skill);
    }
  }

  const level3 = Array.from(level3Map.values());
  console.log(`   ${level2.length} → ${level3.length} (去除 ${level2.length - level3.length} 条)`);

  // ========== 统计 ==========
  const stats = {
    input: skills.length,
    after_level1: level1.length,
    after_level2: level2.length,
    after_level3: level3.length,
    total_removed: skills.length - level3.length,
    dedup_rate: ((skills.length - level3.length) / skills.length * 100).toFixed(1) + "%",
    multi_source: level3.filter((s) => s.all_source_ids.length > 1).length,
  };

  console.log("\n📊 去重统计:");
  console.log(`   输入: ${stats.input}`);
  console.log(`   一级去重后: ${stats.after_level1}`);
  console.log(`   二级去重后: ${stats.after_level2}`);
  console.log(`   三级去重后: ${stats.after_level3}`);
  console.log(`   总去除: ${stats.total_removed} (${stats.dedup_rate})`);
  console.log(`   多来源 Skill: ${stats.multi_source}`);

  // 保存
  ensureDir(OUTPUT_DIR);
  writeJson(join(OUTPUT_DIR, "deduped.json"), level3);
  writeJson(join(OUTPUT_DIR, "dedupe-stats.json"), stats);

  console.log(`\n💾 已保存到 ${OUTPUT_DIR}/deduped.json`);
}

main().catch(console.error);
