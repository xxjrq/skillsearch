#!/usr/bin/env npx tsx
/**
 * 验证分类体系 (data/taxonomy/categories.json) 的完整性。
 *
 * 检查项：
 * - 一级分类恰好 20 个
 * - 二级分类总数 >= 100
 * - 无重复 slug（一级和二级各自及交叉）
 * - 每个一级分类至少有 1 个二级分类
 * - 一级分类 slug 与 Zod 枚举一致
 * - 图标字段非空
 * - 验证 agents.json 恰好 8 个平台
 * - 验证 tag-aliases.json 格式正确
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  categoriesSchema,
  agentsSchema,
  tagAliasesSchema,
  PRIMARY_CATEGORY_SLUGS,
  AGENT_SLUGS,
} from "../../src/lib/schemas/skill.js";

const TAXONOMY_DIR = resolve(import.meta.dirname, "../../data/taxonomy");

interface ValidationError {
  file: string;
  message: string;
}

async function main() {
  const errors: ValidationError[] = [];

  // ── 验证 categories.json ──────────────────────────────────
  const categoriesPath = resolve(TAXONOMY_DIR, "categories.json");
  let categories: unknown;
  try {
    categories = JSON.parse(await readFile(categoriesPath, "utf-8"));
  } catch (e) {
    errors.push({ file: "categories.json", message: `JSON 解析失败: ${e}` });
    reportErrors(errors);
    process.exit(1);
  }

  const catResult = categoriesSchema.safeParse(categories);
  if (!catResult.success) {
    for (const issue of catResult.error.issues) {
      errors.push({
        file: "categories.json",
        message: `[${issue.path.join(".")}] ${issue.message}`,
      });
    }
    reportErrors(errors);
    process.exit(1);
  }

  const cats = catResult.data;

  // 一级分类恰好 20 个
  if (cats.length !== 20) {
    errors.push({
      file: "categories.json",
      message: `一级分类数量为 ${cats.length}，期望恰好 20 个`,
    });
  }

  // 一级分类 slug 与枚举一致
  const catSlugs = cats.map((c) => c.slug);
  const expectedSlugs = new Set<string>(PRIMARY_CATEGORY_SLUGS);
  for (const slug of catSlugs) {
    if (!expectedSlugs.has(slug)) {
      errors.push({
        file: "categories.json",
        message: `一级分类 slug "${slug}" 不在预定义的 20 个枚举中`,
      });
    }
  }
  for (const expected of expectedSlugs) {
    if (!catSlugs.includes(expected as (typeof catSlugs)[number])) {
      errors.push({
        file: "categories.json",
        message: `缺少预定义的一级分类 "${expected}"`,
      });
    }
  }

  // 无重复一级 slug
  const primarySlugSet = new Set<string>();
  for (const cat of cats) {
    if (primarySlugSet.has(cat.slug)) {
      errors.push({
        file: "categories.json",
        message: `一级分类 slug 重复: "${cat.slug}"`,
      });
    }
    primarySlugSet.add(cat.slug);
  }

  // 统计二级分类
  let totalSecondary = 0;
  const allSecondarySlugs = new Set<string>();
  const secondaryNameZhSet = new Set<string>();

  for (const cat of cats) {
    if (cat.children.length === 0) {
      errors.push({
        file: "categories.json",
        message: `一级分类 "${cat.slug}" 没有二级分类`,
      });
    }

    for (const child of cat.children) {
      totalSecondary++;

      // 二级 slug 不得与一级 slug 重复
      if (primarySlugSet.has(child.slug)) {
        errors.push({
          file: "categories.json",
          message: `二级分类 slug "${child.slug}" 与一级分类重复`,
        });
      }

      // 二级 slug 全局唯一
      if (allSecondarySlugs.has(child.slug)) {
        errors.push({
          file: "categories.json",
          message: `二级分类 slug 重复: "${child.slug}"`,
        });
      }
      allSecondarySlugs.add(child.slug);

      // 检查同义重复（中文名相同视为同义重复）
      if (secondaryNameZhSet.has(child.name_zh)) {
        errors.push({
          file: "categories.json",
          message: `二级分类中文名重复（可能同义）: "${child.name_zh}" (${child.slug})`,
        });
      }
      secondaryNameZhSet.add(child.name_zh);
    }
  }

  // 二级分类总数 >= 100
  if (totalSecondary < 100) {
    errors.push({
      file: "categories.json",
      message: `二级分类总数为 ${totalSecondary}，期望 >= 100`,
    });
  }

  // ── 验证 agents.json ──────────────────────────────────────
  const agentsPath = resolve(TAXONOMY_DIR, "agents.json");
  let agentsRaw: unknown;
  try {
    agentsRaw = JSON.parse(await readFile(agentsPath, "utf-8"));
  } catch (e) {
    errors.push({ file: "agents.json", message: `JSON 解析失败: ${e}` });
  }

  if (agentsRaw) {
    const agentsResult = agentsSchema.safeParse(agentsRaw);
    if (!agentsResult.success) {
      for (const issue of agentsResult.error.issues) {
        errors.push({
          file: "agents.json",
          message: `[${issue.path.join(".")}] ${issue.message}`,
        });
      }
    } else {
      const agents = agentsResult.data;
      if (agents.length !== 8) {
        errors.push({
          file: "agents.json",
          message: `Agent 平台数量为 ${agents.length}，期望恰好 8 个`,
        });
      }

      const agentSlugs = agents.map((a) => a.slug);
      const expectedAgentSlugs = new Set<string>(AGENT_SLUGS);
      for (const slug of agentSlugs) {
        if (!expectedAgentSlugs.has(slug)) {
          errors.push({
            file: "agents.json",
            message: `Agent slug "${slug}" 不在预定义枚举中`,
          });
        }
      }
    }
  }

  // ── 验证 tag-aliases.json ─────────────────────────────────
  const aliasesPath = resolve(TAXONOMY_DIR, "tag-aliases.json");
  let aliasesRaw: unknown;
  try {
    aliasesRaw = JSON.parse(await readFile(aliasesPath, "utf-8"));
  } catch (e) {
    errors.push({ file: "tag-aliases.json", message: `JSON 解析失败: ${e}` });
  }

  if (aliasesRaw) {
    const aliasesResult = tagAliasesSchema.safeParse(aliasesRaw);
    if (!aliasesResult.success) {
      for (const issue of aliasesResult.error.issues) {
        errors.push({
          file: "tag-aliases.json",
          message: `[${issue.path.join(".")}] ${issue.message}`,
        });
      }
    }
  }

  // ── 输出结果 ──────────────────────────────────────────────
  reportErrors(errors);

  if (errors.length > 0) {
    process.exit(1);
  } else {
    console.log(`✅ 分类体系验证通过：`);
    console.log(`   一级分类: ${cats.length} 个`);
    console.log(`   二级分类: ${totalSecondary} 个`);
    console.log(`   Agent 平台: ${(agentsRaw as unknown[]).length} 个`);
  }
}

function reportErrors(errors: ValidationError[]) {
  if (errors.length > 0) {
    console.error(`\n❌ 分类体系验证失败，共 ${errors.length} 个错误：\n`);
    for (const err of errors) {
      console.error(`  ${err.file}: ${err.message}`);
    }
  }
}

main().catch((e) => {
  console.error("验证脚本执行失败:", e);
  process.exit(1);
});
