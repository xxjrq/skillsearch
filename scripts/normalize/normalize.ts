/**
 * 标准化脚本 — 将不同来源的原始数据统一为标准格式
 *
 * 用法: npx tsx scripts/normalize/normalize.ts
 *
 * 功能:
 * - 读取 data/sources/raw/ 下所有原始数据
 * - 字段映射统一
 * - 中文摘要生成（英文标记为机器辅助翻译）
 * - 分类自动推断（基于关键词匹配）
 * - 低置信度分类标记为待复核
 * - 输出到 data/skills/normalized.json
 */
import { join } from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { readJson, writeJson, ensureDir, detectLang } from "../ingest/utils.js";
import type { RawSkill, NormalizedSkill } from "../ingest/types.js";

const PROJECT_ROOT = join(__dirname, "../..");
const RAW_DIR = join(PROJECT_ROOT, "data/sources/raw");
const OUTPUT_DIR = join(PROJECT_ROOT, "data/skills");

/** 分类关键词映射 */
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "coding": [
    "code", "coding", "programming", "developer", "debug", "refactor",
    "review", "test", "lint", "format", "compile", "build", "deploy",
    "git", "commit", "pr", "pull-request", "merge", "branch",
    "typescript", "javascript", "python", "rust", "go", "java",
    "react", "vue", "angular", "svelte", "next", "nuxt",
    "api", "rest", "graphql", "database", "sql", "nosql",
    "docker", "kubernetes", "ci", "cd", "devops",
    "代码", "编程", "开发", "调试", "重构", "审查", "测试", "部署",
  ],
  "writing": [
    "write", "writing", "blog", "article", "essay", "copywriting",
    "content", "documentation", "readme", "changelog", "release-note",
    "translate", "translation", "localize", "localization",
    "proofread", "edit", "grammar", "spell",
    "写作", "文案", "博客", "文章", "翻译", "校对", "编辑",
  ],
  "analysis": [
    "analyze", "analysis", "research", "investigate", "evaluate",
    "compare", "benchmark", "metric", "statistics", "data",
    "report", "summary", "insight", "trend",
    "分析", "研究", "评估", "比较", "报告", "总结", "数据",
  ],
  "automation": [
    "automate", "automation", "workflow", "pipeline", "script",
    "schedule", "cron", "trigger", "webhook", "bot",
    "scrape", "crawl", "fetch", "monitor", "watch",
    "自动化", "工作流", "脚本", "定时", "监控", "爬虫",
  ],
  "design": [
    "design", "ui", "ux", "figma", "sketch", "prototype",
    "layout", "color", "typography", "icon", "logo", "brand",
    "css", "style", "animation", "motion", "responsive",
    "设计", "界面", "原型", "布局", "颜色", "图标", "动画",
  ],
  "video": [
    "video", "film", "movie", "animation", "motion", "render",
    "remotion", "ffmpeg", "edit", "cut", "transition", "effect",
    "subtitle", "caption", "audio", "sound", "music",
    "视频", "动画", "渲染", "剪辑", "字幕", "音频", "音乐",
  ],
  "image": [
    "image", "photo", "picture", "draw", "paint", "illustration",
    "generate", "diffusion", "stable", "midjourney", "dall-e",
    "svg", "canvas", "pixel", "icon", "avatar",
    "图片", "照片", "绘画", "插画", "生成", "图标", "头像",
  ],
  "productivity": [
    "productivity", "task", "todo", "note", "calendar", "reminder",
    "email", "message", "chat", "meeting", "schedule",
    "file", "folder", "organize", "manage", "track",
    "效率", "任务", "待办", "笔记", "日历", "提醒", "邮件", "管理",
  ],
  "security": [
    "security", "vulnerability", "audit", "scan", "encrypt",
    "auth", "token", "permission", "access", "firewall",
    "安全", "漏洞", "审计", "扫描", "加密", "认证", "权限",
  ],
  "ai-ml": [
    "ai", "ml", "machine-learning", "deep-learning", "neural",
    "model", "train", "fine-tune", "inference", "embedding",
    "llm", "gpt", "claude", "transformer", "prompt",
    "人工智能", "机器学习", "深度学习", "模型", "训练", "推理",
  ],
};

/** 推断分类 */
function inferCategory(skill: RawSkill): {
  category: string;
  confidence: "high" | "medium" | "low";
  needs_review: boolean;
} {
  const tags = Array.isArray(skill.tags) ? skill.tags : [];
  const text = `${skill.name || ""} ${skill.description || ""} ${tags.join(" ")}`.toLowerCase();
  const scores: Record<string, number> = {};

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const kw of keywords) {
      if (text.includes(kw.toLowerCase())) {
        score += kw.length > 3 ? 2 : 1; // 长关键词权重更高
      }
    }
    if (score > 0) {
      scores[category] = score;
    }
  }

  const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    return { category: "other", confidence: "low", needs_review: true };
  }

  const [bestCategory, bestScore] = entries[0];
  const secondScore = entries.length > 1 ? entries[1][1] : 0;

  // 高置信度：得分 >= 4 且领先第二名至少 2 分
  if (bestScore >= 4 && bestScore - secondScore >= 2) {
    return { category: bestCategory, confidence: "high", needs_review: false };
  }

  // 中置信度：得分 >= 2
  if (bestScore >= 2) {
    return { category: bestCategory, confidence: "medium", needs_review: false };
  }

  // 低置信度
  return { category: bestCategory, confidence: "low", needs_review: true };
}

/** 生成中文摘要 */
function generateSummaryZh(skill: RawSkill): {
  summary_zh: string;
  machine_translated: boolean;
} {
  const lang = skill.description_lang;

  if (lang === "zh") {
    // 已经是中文，直接使用
    return { summary_zh: skill.description, machine_translated: false };
  }

  if (lang === "mixed") {
    // 混合语言，保留原文
    return { summary_zh: skill.description, machine_translated: false };
  }

  // 英文或其他语言，标记为需要翻译
  // 实际翻译由 LLM 完成，这里先标记
  return {
    summary_zh: skill.description, // 保留原文，后续由 LLM 翻译
    machine_translated: true,
  };
}

/** 标准化单个 Skill */
function normalizeSkill(raw: RawSkill): NormalizedSkill {
  const { summary_zh, machine_translated } = generateSummaryZh(raw);
  const { category, confidence, needs_review } = inferCategory(raw);

  return {
    ...raw,
    summary_zh,
    summary_zh_machine_translated: machine_translated,
    category,
    category_confidence: confidence,
    category_needs_review: needs_review,
  };
}

/** 主函数 */
async function main() {
  console.log("🔄 标准化原始数据\n");

  if (!existsSync(RAW_DIR)) {
    console.error("❌ 原始数据目录不存在:", RAW_DIR);
    process.exit(1);
  }

  // 读取所有原始数据文件
  const files = readdirSync(RAW_DIR).filter(
    (f) => f.endsWith(".json") && !f.endsWith("-links.json")
  );

  console.log(`📂 发现 ${files.length} 个原始数据文件`);

  const allSkills: NormalizedSkill[] = [];

  for (const file of files) {
    const filePath = join(RAW_DIR, file);
    try {
      const data = readJson<RawSkill[]>(filePath);
      if (!Array.isArray(data)) {
        console.warn(`  ⚠️  ${file} 不是数组格式，跳过`);
        continue;
      }

      console.log(`  📄 ${file}: ${data.length} 条记录`);

      for (const raw of data) {
        const normalized = normalizeSkill(raw);
        allSkills.push(normalized);
      }
    } catch (err) {
      console.error(`  ❌ 读取 ${file} 失败:`, err);
    }
  }

  // 统计
  const stats = {
    total: allSkills.length,
    by_category: {} as Record<string, number>,
    by_confidence: { high: 0, medium: 0, low: 0 },
    needs_review: 0,
    machine_translated: 0,
  };

  for (const skill of allSkills) {
    stats.by_category[skill.category] = (stats.by_category[skill.category] || 0) + 1;
    stats.by_confidence[skill.category_confidence]++;
    if (skill.category_needs_review) stats.needs_review++;
    if (skill.summary_zh_machine_translated) stats.machine_translated++;
  }

  // 保存
  ensureDir(OUTPUT_DIR);
  writeJson(join(OUTPUT_DIR, "normalized.json"), allSkills);
  writeJson(join(OUTPUT_DIR, "normalize-stats.json"), stats);

  console.log("\n📊 标准化统计:");
  console.log(`   总计: ${stats.total}`);
  console.log(`   分类分布:`, stats.by_category);
  console.log(`   置信度: 高=${stats.by_confidence.high} 中=${stats.by_confidence.medium} 低=${stats.by_confidence.low}`);
  console.log(`   待复核: ${stats.needs_review}`);
  console.log(`   机器翻译: ${stats.machine_translated}`);
  console.log(`\n💾 已保存到 ${OUTPUT_DIR}/normalized.json`);
}

main().catch(console.error);
