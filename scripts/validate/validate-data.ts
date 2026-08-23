#!/usr/bin/env npx tsx
/**
 * 验证 data/skills/skills.json 的完整性和合规性。
 *
 * 检查项：
 * - Zod Schema 合规
 * - 一级分类必须是 20 个之一
 * - 二级分类必须存在于 taxonomy
 * - 标签至少 2 个
 * - 每个 Skill 有且只有一个一级分类
 * - 来源地址、采集日期、核验状态必填
 * - github_stars 未知时用 null 不用 0
 * - id 全局唯一
 * - slug 全局唯一
 * - 每个一级分类至少 15 个有效 Skill（不足输出警告）
 * - "其他"/"待分类" 不超过 5%
 * - 100% 条目有来源地址、采集日期和核验状态
 * - 去重率统计
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { skillSchema, categoriesSchema, PRIMARY_CATEGORY_SLUGS } from "../../src/lib/schemas/skill.js";

const SKILLS_PATH = resolve(import.meta.dirname, "../../data/skills/skills.json");
const DEDUPED_PATH = resolve(import.meta.dirname, "../../data/skills/deduped.json");
const TAXONOMY_PATH = resolve(import.meta.dirname, "../../data/taxonomy/categories.json");

interface ValidationError {
  file: string;
  field?: string;
  message: string;
}

interface ValidationWarning {
  file: string;
  field?: string;
  message: string;
}

async function main() {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  // 加载分类体系，构建合法二级分类集合
  const taxonomyRaw = JSON.parse(await readFile(TAXONOMY_PATH, "utf-8"));
  const taxonomy = categoriesSchema.parse(taxonomyRaw);
  const validSecondarySlugs = new Set<string>();
  const validPrimarySlugs = new Set<string>(PRIMARY_CATEGORY_SLUGS);
  const primaryToChildren = new Map<string, Set<string>>();

  for (const cat of taxonomy) {
    const childSlugs = new Set<string>();
    for (const child of cat.children) {
      validSecondarySlugs.add(child.slug);
      childSlugs.add(child.slug);
    }
    primaryToChildren.set(cat.slug, childSlugs);
  }

  // 读取 skills.json
  let skillsRaw: unknown;
  try {
    skillsRaw = JSON.parse(await readFile(SKILLS_PATH, "utf-8"));
  } catch (e) {
    console.error(`❌ 无法读取 ${SKILLS_PATH}: ${e}`);
    process.exit(1);
  }

  if (!Array.isArray(skillsRaw)) {
    console.error("❌ skills.json 必须是数组格式");
    process.exit(1);
  }

  const skills = skillsRaw as Array<Record<string, unknown>>;
  console.log(`📂 读取 ${skills.length} 条 Skill 记录\n`);

  // 统计
  const countByPrimary = new Map<string, number>();
  let missingSourceUrl = 0;
  let missingCollectedAt = 0;
  let missingVerificationStatus = 0;
  let zeroStarsWithRepo = 0;
  let nullStars = 0;

  for (let i = 0; i < skills.length; i++) {
    const raw = skills[i];
    const file = `skills[${i}]`;

    // Zod schema 验证
    const result = skillSchema.safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          file,
          field: issue.path.join("."),
          message: issue.message,
        });
      }
      continue;
    }

    const skill = result.data;

    // id 唯一性
    if (seenIds.has(skill.id)) {
      errors.push({ file, field: "id", message: `重复 id: ${skill.id}` });
    }
    seenIds.add(skill.id);

    // slug 唯一性
    if (seenSlugs.has(skill.slug)) {
      errors.push({ file, field: "slug", message: `重复 slug: ${skill.slug}` });
    }
    seenSlugs.add(skill.slug);

    // 一级分类合法性（Zod enum 已检查，双重确认）
    if (!validPrimarySlugs.has(skill.primary_category)) {
      errors.push({
        file,
        field: "primary_category",
        message: `非法一级分类: ${skill.primary_category}`,
      });
    }

    // 统计一级分类数量
    countByPrimary.set(
      skill.primary_category,
      (countByPrimary.get(skill.primary_category) || 0) + 1
    );

    // 二级分类必须存在于 taxonomy
    for (const sec of skill.secondary_categories) {
      if (!validSecondarySlugs.has(sec)) {
        errors.push({
          file,
          field: "secondary_categories",
          message: `二级分类 "${sec}" 不存在于 taxonomy`,
        });
      }
    }

    // 二级分类应属于该一级分类（警告级别）
    const children = primaryToChildren.get(skill.primary_category);
    if (children) {
      for (const sec of skill.secondary_categories) {
        if (!children.has(sec)) {
          warnings.push({
            file,
            field: "secondary_categories",
            message: `二级分类 "${sec}" 不属于一级分类 "${skill.primary_category}"`,
          });
        }
      }
    }

    // 来源地址必填
    if (!skill.source_url) {
      missingSourceUrl++;
      errors.push({ file, field: "source_url", message: "缺少来源地址" });
    }

    // 采集日期必填
    if (!skill.collected_at) {
      missingCollectedAt++;
      errors.push({ file, field: "collected_at", message: "缺少采集日期" });
    }

    // 核验状态必填
    if (!skill.verification_status) {
      missingVerificationStatus++;
      errors.push({ file, field: "verification_status", message: "缺少核验状态" });
    }

    // github_stars 为 0 时发出警告（应该用 null）
    if (skill.github_stars === 0 && skill.repository_url === null) {
      zeroStarsWithRepo++;
      errors.push({
        file,
        field: "github_stars",
        message: "无 GitHub 仓库时 github_stars 应为 null 而非 0",
      });
    }

    if (skill.github_stars === null) {
      nullStars++;
    }
  }

  // ── 新增检查 ─────────────────────────────────────────────

  // 每个一级分类至少 15 个有效 Skill（不足输出警告）
  const totalSkills = skills.length;
  const under15Categories: Array<{ slug: string; name: string; count: number }> = [];
  for (const slug of PRIMARY_CATEGORY_SLUGS) {
    const count = countByPrimary.get(slug) || 0;
    if (count < 15) {
      const cat = taxonomy.find((c) => c.slug === slug);
      under15Categories.push({ slug, name: cat?.name_zh || slug, count });
    }
  }

  // "其他"/"待分类" 不超过 5%
  const otherCount = countByPrimary.get("other") || 0;
  const otherPct = totalSkills > 0 ? (otherCount / totalSkills) * 100 : 0;
  if (otherPct > 5) {
    warnings.push({
      file: "skills.json",
      field: "primary_category",
      message: `"其他"分类占比 ${otherPct.toFixed(1)}% 超过 5% 阈值`,
    });
  }

  // 去重率统计
  let dedupedCount = 0;
  try {
    const dedupedRaw = JSON.parse(await readFile(DEDUPED_PATH, "utf-8"));
    if (Array.isArray(dedupedRaw)) {
      dedupedCount = dedupedRaw.length;
    }
  } catch {
    // deduped.json 不存在，跳过
  }

  // ── 输出结果 ─────────────────────────────────────────────

  console.log("📊 验证统计:");
  console.log(`   总计: ${totalSkills} 条`);
  console.log(`   唯一 id: ${seenIds.size}`);
  console.log(`   唯一 slug: ${seenSlugs.size}`);
  console.log(`   Star 未知(null): ${nullStars} 条`);
  if (dedupedCount > 0) {
    const dedupRate = ((dedupedCount - totalSkills) / dedupedCount * 100).toFixed(1);
    console.log(`   去重率: ${dedupRate}% (${dedupedCount} → ${totalSkills})`);
  }

  console.log("\n📂 一级分类分布:");
  for (const slug of PRIMARY_CATEGORY_SLUGS) {
    const count = countByPrimary.get(slug) || 0;
    const cat = taxonomy.find((c) => c.slug === slug);
    const name = cat?.name_zh || slug;
    const pct = totalSkills > 0 ? ((count / totalSkills) * 100).toFixed(1) : "0.0";
    const marker = count < 15 ? " ⚠️" : "";
    console.log(`   ${name} (${slug}): ${count} (${pct}%)${marker}`);
  }

  if (under15Categories.length > 0) {
    console.log(`\n❌ 以下分类不足 15 个 Skill（硬门槛）:`);
    for (const { slug, name, count } of under15Categories) {
      console.log(`   - ${name} (${slug}): ${count}`);
      errors.push({
        file: "skills.json",
        field: "primary_category",
        message: `分类 "${name}" (${slug}) 只有 ${count} 个 Skill，不足最低 15 个`,
      });
    }
  }

  console.log(`\n📈 "其他"分类占比: ${otherPct.toFixed(1)}%`);

  // 输出警告
  if (warnings.length > 0) {
    console.log(`\n⚠️  共 ${warnings.length} 个警告:`);
    for (const warn of warnings.slice(0, 20)) {
      const field = warn.field ? ` [${warn.field}]` : "";
      console.log(`   ${warn.file}${field}: ${warn.message}`);
    }
    if (warnings.length > 20) {
      console.log(`   ... 还有 ${warnings.length - 20} 个警告`);
    }
  }

  // 输出错误
  if (errors.length > 0) {
    console.error(`\n❌ 验证失败，共 ${errors.length} 个错误：\n`);
    for (const err of errors.slice(0, 50)) {
      const field = err.field ? ` [${err.field}]` : "";
      console.error(`  ${err.file}${field}: ${err.message}`);
    }
    if (errors.length > 50) {
      console.error(`  ... 还有 ${errors.length - 50} 个错误`);
    }
    process.exit(1);
  } else {
    console.log(`\n✅ 全部 ${totalSkills} 个 Skill 验证通过。`);
    if (warnings.length > 0) {
      console.log(`   (${warnings.length} 个警告，详见上方)`);
    }
  }
}

main().catch((e) => {
  console.error("验证脚本执行失败:", e);
  process.exit(1);
});
