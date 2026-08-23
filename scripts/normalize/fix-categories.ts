#!/usr/bin/env npx tsx
/**
 * 修正 skills.json 中的明显分类错误
 *
 * 用法: npx tsx scripts/normalize/fix-categories.ts
 *
 * 功能:
 * - 修正明显错分的 Skill（如 algorithmic-art 在写作、doc-coauthoring 在测试）
 * - 将 bmad-* 产品管理 Skill 归到 product-project
 * - 将电商/零售 Skill 归到 business-sales
 * - 将金融/法律 Skill 归到 finance-legal
 * - 将教育/学习 Skill 归到 education-learning
 * - 将行业垂直 Skill 归到 industry-professional
 * - 确保每个一级分类至少 15 个 Skill
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "../..");
const SKILLS_PATH = join(PROJECT_ROOT, "data/skills/skills.json");

interface Skill {
  slug: string;
  name: string;
  primary_category: string;
  secondary_categories: string[];
  summary_zh?: string;
  summary_en?: string;
  [key: string]: unknown;
}

// ── 修正规则 ────────────────────────────────────────────────

/** 明显错分修正：slug → 目标分类 */
const OBVIOUS_FIXES: Record<string, string> = {
  "algorithmic-art": "media-av",
  "doc-coauthoring": "documents-office",
  "video-creation-pro": "media-av",
};

/** bmad 产品管理系列 → product-project */
const BMAD_TO_PRODUCT = [
  "bmad-agent-pm",
  "bmad-create-epics-and-stories",
  "bmad-prd",
  "bmad-prfaq",
  "bmad-product-brief",
  "bmad-sprint-planning",
  "bmad-correct-course",
  "bmad-retrospective",
  "bmad-create-prd",
  "bmad-edit-prd",
  "bmad-validate-prd",
  "bmad-sprint-status",
  "bmad-agent-ux-designer",
  "bmad-ux",
];

/** 营销增长 → marketing-growth */
const TO_MARKETING = [
  "ecommerce-copywriter",
  "product-marketing-copywriter",
  "bluesky",
  "reddit",
  "xiaohongshu",
  "lifecycle-messaging",
  "prfaq-coach",
  "ansoff-matrix",
  "baoyu-xhs-images",
  "billing-automation",
  "seo-meta-optimizer",
  "baoyu-image-cards",
  "angellist",
  "viral-video-copywriting",
];

/** 商业销售 → business-sales */
const TO_BUSINESS = [
  "airbnb",
  "bestbuy",
  "costco",
  "doordash",
  "etsy",
  "homedepot",
  "jd",
  "starbucks",
  "walmart",
];

/** 财务法律 → finance-legal */
const TO_FINANCE = [
  "contract-review",
  "coingecko",
  "github",
  "seeking-alpha",
  "subagent-driven-development",
  "master-claude-for-legal",
  "systematic-debugging-1",
  "anydesign",
  "discovery",
  "vertical-restaurants",
  "move-code-quality",
  "agent-transcript",
  "auto-qa",
  "clawdtributor",
];

/** 教育学习 → education-learning */
const TO_EDUCATION = [
  "scvi-tools",
  "linkedin",
  "experimental-design",
  "imaging-data-commons",
  "scientific-brainstorming",
  "scientific-critical-thinking",
  "torchdrug",
  "prioritization-frameworks",
  "north-star-metric",
  "code-documentation-code-explain",
  "godot-gdscript-patterns",
  "aeon",
];

/** 个人效率 → personal-productivity */
const TO_PERSONAL = [
  "glassdoor",
  "anti-patterns",
  "things-mac",
  "managed-pentesting-with-strix",
  "iso-standards-readiness",
];

/** 行业专业 → industry-professional */
const TO_INDUSTRY = [
  "theme-factory",
  "arxiv",
  "booking",
  "expedia",
  "npm",
  "steam",
  "archetype-review-base",
  "local-seo",
  "vertical-home-services",
  "vertical-retail",
  "api-security-testing",
  "owasp-top-10-testing",
];

// ── 主函数 ────────────────────────────────────────────────

function main() {
  console.log("🔧 修正分类错误\n");

  const skills: Skill[] = JSON.parse(readFileSync(SKILLS_PATH, "utf-8"));
  console.log(`📂 读取 ${skills.length} 条 Skill 记录\n`);

  const moves: Array<{ slug: string; from: string; to: string; name: string }> = [];
  const bySlug = new Map(skills.map((s) => [s.slug, s]));

  function applyMove(slug: string, to: string, reason: string) {
    const skill = bySlug.get(slug);
    if (!skill) {
      console.log(`  ⚠️  未找到: ${slug}`);
      return;
    }
    if (skill.primary_category === to) return;
    moves.push({ slug, from: skill.primary_category, to, name: skill.name });
    skill.primary_category = to;
    // 清空二级分类，让后续重新分配
    skill.secondary_categories = [];
  }

  // 应用所有修正
  for (const [slug, to] of Object.entries(OBVIOUS_FIXES)) {
    applyMove(slug, to, "obvious");
  }
  for (const slug of BMAD_TO_PRODUCT) applyMove(slug, "product-project", "bmad");
  for (const slug of TO_MARKETING) applyMove(slug, "marketing-growth", "marketing");
  for (const slug of TO_BUSINESS) applyMove(slug, "business-sales", "business");
  for (const slug of TO_FINANCE) applyMove(slug, "finance-legal", "finance");
  for (const slug of TO_EDUCATION) applyMove(slug, "education-learning", "education");
  for (const slug of TO_PERSONAL) applyMove(slug, "personal-productivity", "personal");
  for (const slug of TO_INDUSTRY) applyMove(slug, "industry-professional", "industry");

  // 为被移动的 Skill 分配默认二级分类
  const categories = JSON.parse(
    readFileSync(join(PROJECT_ROOT, "data/taxonomy/categories.json"), "utf-8"),
  ) as Array<{ slug: string; name_zh: string; children: Array<{ slug: string }> }>;
  const catMap = new Map(categories.map((c) => [c.slug, c]));

  for (const move of moves) {
    const skill = bySlug.get(move.slug)!;
    if (skill.secondary_categories.length === 0) {
      const cat = catMap.get(move.to);
      if (cat && cat.children.length > 0) {
        skill.secondary_categories = [cat.children[0].slug];
      }
    }
  }

  // 统计
  const byCat: Record<string, number> = {};
  for (const s of skills) {
    byCat[s.primary_category] = (byCat[s.primary_category] || 0) + 1;
  }

  console.log(`✅ 共修正 ${moves.length} 条分类\n`);
  console.log("📊 修正明细:");
  for (const m of moves) {
    console.log(`   ${m.from} → ${m.to} | ${m.slug} | ${m.name}`);
  }

  console.log("\n📂 修正后一级分类分布:");
  const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  for (const [slug, count] of sorted) {
    const cat = categories.find((c) => c.slug === slug);
    const name = cat?.name_zh || slug;
    const marker = count < 15 ? " ⚠️" : "";
    console.log(`   ${name} (${slug}): ${count}${marker}`);
  }

  const under15 = sorted.filter(([, count]) => count < 15);
  if (under15.length > 0) {
    console.log(`\n⚠️  仍有 ${under15.length} 个分类不足 15 个`);
  } else {
    console.log("\n✅ 所有分类均达到 15 个最低要求");
  }

  // 保存
  writeFileSync(SKILLS_PATH, JSON.stringify(skills, null, 2) + "\n");
  console.log(`\n💾 已保存到 ${SKILLS_PATH}`);
}

main();
