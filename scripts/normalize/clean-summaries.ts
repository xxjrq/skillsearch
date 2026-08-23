#!/usr/bin/env npx tsx
/**
 * 中文摘要清洗脚本 — 清除垃圾摘要并生成真正的中文摘要
 *
 * 用法: npx tsx scripts/normalize/clean-summaries.ts
 *
 * 功能:
 * - 识别垃圾摘要（[译] >、[译] |、[译] |-、过短、纯标点等）
 * - 对垃圾摘要：基于 summary_en 生成简洁中文说明；无英文则用名称+来源推断
 * - 对已有但质量差的摘要：全英文的尝试生成中文；已是中文的去掉 [译] 前缀
 * - 无法生成有意义中文时保留英文、去掉 [译]，并标记 summary_zh_quality: "needs_review"
 * - 输出清洗统计
 */
import { join } from "node:path";
import { readJson, writeJson } from "../ingest/utils.js";

const PROJECT_ROOT = join(__dirname, "../..");
const SKILLS_PATH = join(PROJECT_ROOT, "data/skills/skills.json");

const PREFIX = "[译]";
const MIN_CONTENT_LEN = 10;
const MAX_SUMMARY_LEN = 500;

interface SkillRecord {
  id: string;
  name: string;
  summary_zh: string;
  summary_en: string | null;
  publisher?: string;
  source_kind?: string;
  summary_zh_quality?: string;
  [key: string]: unknown;
}

/** 去掉 [译] 前缀后的内容 */
function stripPrefix(text: string): string {
  return text.replace(/^\[译\]\s*/, "").trim();
}

/** 是否包含中文字符 */
function hasChinese(text: string): boolean {
  return /[一-鿿]/.test(text);
}

/** 是否只包含标点、符号或空白（无字母无汉字无数字） */
function isPunctuationOnly(text: string): boolean {
  return !/[a-zA-Z0-9一-鿿]/.test(text);
}

/** 判断是否为垃圾摘要 */
function isGarbage(stripped: string): boolean {
  if (!stripped) return true;
  if (isPunctuationOnly(stripped)) return true;
  if (stripped.length < MIN_CONTENT_LEN) return true;
  // 以 markdown 引用、表格、列表符号开头
  if (/^[>|]/.test(stripped)) return true;
  if (/^-+\s*$/.test(stripped)) return true;
  if (/^-\s*[>|]/.test(stripped)) return true;
  return false;
}

/** 清理英文摘要：去掉 markdown 符号、折叠空白 */
function cleanEnglish(text: string): string {
  return text
    .replace(/^[>|\-\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 常见动词 → 中文 */
const VERB_MAP: Array<[RegExp, string]> = [
  [/\b(create|generat|build|make|craft|author|write|scaffold)\w*\b/i, "创建"],
  [/\b(manag|organiz|maintain|administer)\w*\b/i, "管理"],
  [/\b(edit|modif|updat|rewrit|refactor|improv|enhanc|optimi[sz])\w*\b/i, "优化"],
  [/\b(analy[sz]|evaluat|assess|review|audit|inspect|check|validat|verif)\w*\b/i, "分析"],
  [/\b(test|debug|troubleshoot|diagnos|fix)\w*\b/i, "调试"],
  [/\b(deploy|publish|release|ship|launch)\w*\b/i, "部署"],
  [/\b(monitor|track|watch|observ|measur)\w*\b/i, "监控"],
  [/\b(search|find|discover|retriev|query|lookup)\w*\b/i, "检索"],
  [/\b(convert|transform|translat|locali[sz]|migrat)\w*\b/i, "转换"],
  [/\b(automat|orchestrat|streamlin)\w*\b/i, "自动化"],
  [/\b(design|prototyp|wirefram|mock)\w*\b/i, "设计"],
  [/\b(render|animat|visuali[sz])\w*\b/i, "渲染"],
  [/\b(summari[sz]|condens|distill)\w*\b/i, "总结"],
  [/\b(extract|pars|scrap|crawl|fetch|collect|gather)\w*\b/i, "提取"],
  [/\b(learn|teach|train|tutor|explain|document)\w*\b/i, "学习"],
  [/\b(plan|schedul|prioriti[sz])\w*\b/i, "规划"],
  [/\b(secur|protect|encrypt|harden)\w*\b/i, "安全加固"],
  [/\b(integrat|connect|sync|bridge)\w*\b/i, "集成"],
  [/\b(configur|setup|install|bootstrap)\w*\b/i, "配置"],
  [/\b(navigat|brows|explor)\w*\b/i, "浏览"],
  [/\b(record|captur|screenshot)\w*\b/i, "录制"],
  [/\b(commit|merge|branch)\w*\b/i, "版本控制"],
  [/\b(lint|format|prett)\w*\b/i, "代码格式化"],
  [/\b(prompt)\w*\b/i, "提示词"],
  [/\b(chat|convers)\w*\b/i, "对话"],
  [/\b(research|investigat|survey)\w*\b/i, "研究"],
  [/\b(compar|benchmark)\w*\b/i, "对比"],
  [/\b(detect|identif|recogni[sz])\w*\b/i, "检测"],
  [/\b(remov|delet|clean|prun)\w*\b/i, "清理"],
  [/\b(migrat|upgrad)\w*\b/i, "迁移"],
  [/\b(simulat|emulat|mock)\w*\b/i, "模拟"],
];

/** 常见领域名词 → 中文 */
const NOUN_MAP: Array<[RegExp, string]> = [
  [/\bapi\b/i, "API"],
  [/\bapi[\s-]?keys?\b/i, "API 密钥"],
  [/\bcode(base)?\b/i, "代码"],
  [/\b(github|git)\b/i, "Git"],
  [/\b(pull[\s-]?requests?|prs?)\b/i, "PR"],
  [/\bcommits?\b/i, "提交"],
  [/\bissues?\b/i, "Issue"],
  [/\b(workflows?|pipelines?)\b/i, "工作流"],
  [/\bdocuments?\b/i, "文档"],
  [/\b(readme)\b/i, "README"],
  [/\bvideos?\b/i, "视频"],
  [/\bimages?\b/i, "图片"],
  [/\bdata(base)?\b/i, "数据"],
  [/\b(sql|database)\b/i, "数据库"],
  [/\btests?\b/i, "测试"],
  [/\b(errors?|bugs?|issues?)\b/i, "问题"],
  [/\b(logs?|logging)\b/i, "日志"],
  [/\b(config(uration)?s?|settings?)\b/i, "配置"],
  [/\b(files?|folders?)\b/i, "文件"],
  [/\b(pdf|pdfs)\b/i, "PDF"],
  [/\b(markdown|md)\b/i, "Markdown"],
  [/\b(json|yaml|xml|csv)\b/i, "数据格式"],
  [/\b(ui|ux|interface)\b/i, "界面"],
  [/\b(designs?|figma)\b/i, "设计稿"],
  [/\b(websites?|webpages?|web\s?pages?)\b/i, "网页"],
  [/\b(browsers?)\b/i, "浏览器"],
  [/\b(agents?|agentic)\b/i, "Agent"],
  [/\b(llms?|large\s?language\s?models?)\b/i, "大模型"],
  [/\b(prompts?)\b/i, "提示词"],
  [/\b(models?)\b/i, "模型"],
  [/\b(skills?)\b/i, "Skill"],
  [/\b(mcp)\b/i, "MCP"],
  [/\b(servers?)\b/i, "服务器"],
  [/\b(docker|kubernetes|k8s)\b/i, "容器"],
  [/\b(ci|cd|devops)\b/i, "CI/CD"],
  [/\b(security|vulnerabilit\w+)\b/i, "安全"],
  [/\b(tokens?|auth\w*)\b/i, "认证"],
  [/\b(emails?|messages?)\b/i, "消息"],
  [/\b(notes?|tasks?|todos?)\b/i, "任务"],
  [/\b(calendar|schedule)\b/i, "日程"],
  [/\b(slides?|presentations?)\b/i, "演示文稿"],
  [/\b(spreadsheets?|excel)\b/i, "表格"],
  [/\b(charts?|graphs?|dashboards?)\b/i, "图表"],
  [/\b(audio|music|sound)\b/i, "音频"],
  [/\b(subtitles?|captions?)\b/i, "字幕"],
  [/\b(translations?)\b/i, "翻译"],
  [/\b(articles?|blogs?|posts?|essays?)\b/i, "文章"],
  [/\b(reports?)\b/i, "报告"],
  [/\b(resumes?|cvs?)\b/i, "简历"],
  [/\b(presentations?)\b/i, "演示"],
  [/\b(animations?)\b/i, "动画"],
  [/\b(3d|three\.?js)\b/i, "3D"],
  [/\b(games?)\b/i, "游戏"],
  [/\b(cli|command[\s-]?line)\b/i, "命令行"],
  [/\b(typescript|javascript|python|rust|golang|java)\b/i, "代码"],
  [/\b(react|vue|svelte|next\.?js|nuxt)\b/i, "前端"],
  [/\b(css|styles?|tailwind)\b/i, "样式"],
  [/\b(components?)\b/i, "组件"],
  [/\b(plugins?|extensions?)\b/i, "插件"],
  [/\b(themes?)\b/i, "主题"],
  [/\b(icons?|logos?)\b/i, "图标"],
  [/\b(screenshots?)\b/i, "截图"],
  [/\b(projects?)\b/i, "项目"],
  [/\b(repos?|repositories)\b/i, "仓库"],
  [/\b(packages?|dependencies)\b/i, "依赖包"],
  [/\b(releases?|versions?)\b/i, "版本发布"],
  [/\b(changelogs?)\b/i, "更新日志"],
  [/\b(licenses?)\b/i, "许可证"],
  [/\b(pricing|costs?|billing)\b/i, "成本"],
  [/\b(performance|speed)\b/i, "性能"],
  [/\b(memory|context)\b/i, "上下文"],
  [/\b(knowledge)\b/i, "知识"],
  [/\b(research)\b/i, "研究"],
  [/\b(papers?)\b/i, "论文"],
  [/\b(citations?|references?)\b/i, "引用"],
  [/\b(seo)\b/i, "SEO"],
  [/\b(marketing)\b/i, "营销"],
  [/\b(social\s?media)\b/i, "社交媒体"],
  [/\b(tweets?|twitter|x\.com)\b/i, "推文"],
  [/\b(youtube)\b/i, "YouTube"],
  [/\b(bilibili)\b/i, "B站"],
  [/\b(douyin|tiktok)\b/i, "抖音"],
  [/\b(xiaohongshu|redbook)\b/i, "小红书"],
  [/\b(wechat|weixin)\b/i, "微信"],
  [/\b(notion|obsidian)\b/i, "笔记"],
  [/\b(jira|linear)\b/i, "项目跟踪"],
  [/\b(slack|discord)\b/i, "协作消息"],
  [/\b(figma)\b/i, "Figma"],
  [/\b(stripe|payment)\b/i, "支付"],
  [/\b(aws|azure|gcp|cloud)\b/i, "云服务"],
  [/\b(vercel|netlify)\b/i, "部署平台"],
  [/\b(supabase|firebase)\b/i, "后端服务"],
  [/\b(openai|anthropic|claude|gpt|gemini)\b/i, "AI 模型"],
  [/\b(embeddings?|vectors?)\b/i, "向量"],
  [/\b(rag)\b/i, "RAG"],
  [/\b(fine[\s-]?tun\w+)\b/i, "微调"],
  [/\b(training)\b/i, "训练"],
  [/\b(inference)\b/i, "推理"],
  [/\b(eval\w*|benchmarks?)\b/i, "评测"],
  [/\b(datasets?)\b/i, "数据集"],
  [/\b(agents?[\s-]?md)\b/i, "AGENTS.md"],
  [/\b(claude[\s-]?md)\b/i, "CLAUDE.md"],
];

/** 从英文摘要生成简洁中文说明；无法生成时返回 null */
function translateSummary(en: string): string | null {
  const cleaned = cleanEnglish(en);
  if (!cleaned || cleaned.length < 5) return null;

  const verbs: string[] = [];
  for (const [re, zh] of VERB_MAP) {
    if (re.test(cleaned) && !verbs.includes(zh)) {
      verbs.push(zh);
      if (verbs.length >= 2) break;
    }
  }

  const nouns: string[] = [];
  for (const [re, zh] of NOUN_MAP) {
    if (re.test(cleaned) && !nouns.includes(zh)) {
      nouns.push(zh);
      if (nouns.length >= 3) break;
    }
  }

  if (verbs.length === 0 && nouns.length === 0) return null;

  const verbPart = verbs.length > 0 ? verbs.join("、") : "处理";
  // 去掉与结尾重复的 "Skill" 名词
  const filteredNouns = nouns.filter((n) => n !== "Skill");
  const nounPart = filteredNouns.length > 0 ? filteredNouns.join("、") : "相关任务";

  return `用于${verbPart} ${nounPart} 的 Skill`;
}

/** 无英文摘要时，用名称 + 来源推断基本描述 */
function inferFromName(skill: SkillRecord): string {
  const name = String(skill.name || "")
    .replace(/[-_]+/g, " ")
    .trim();
  const publisher = skill.publisher ? `（${skill.publisher}）` : "";
  return `「${name}」${publisher}提供的 Agent Skill`;
}

/** 截断到 schema 上限 */
function clamp(text: string): string {
  if (text.length <= MAX_SUMMARY_LEN) return text;
  return text.slice(0, MAX_SUMMARY_LEN - 1).trimEnd() + "…";
}

interface Stats {
  total: number;
  garbage_before: number;
  garbage_fixed: number;
  english_translated: number;
  chinese_kept: number;
  needs_review: number;
  unchanged: number;
}

function main() {
  const skills = readJson<SkillRecord[]>(SKILLS_PATH);

  const stats: Stats = {
    total: skills.length,
    garbage_before: 0,
    garbage_fixed: 0,
    english_translated: 0,
    chinese_kept: 0,
    needs_review: 0,
    unchanged: 0,
  };

  for (const skill of skills) {
    const raw = String(skill.summary_zh || "");
    const stripped = stripPrefix(raw);

    if (isGarbage(stripped)) {
      stats.garbage_before++;
      const en = skill.summary_en ? cleanEnglish(skill.summary_en) : "";
      let zh: string | null = null;
      if (en && !isGarbage(en)) {
        zh = translateSummary(en);
      }
      if (zh) {
        skill.summary_zh = clamp(`${PREFIX} ${zh}`);
        delete skill.summary_zh_quality;
        stats.garbage_fixed++;
      } else if (en && !isGarbage(en)) {
        // 无法生成有意义中文，保留英文但去掉 [译]，标记待复核
        skill.summary_zh = clamp(en);
        skill.summary_zh_quality = "needs_review";
        stats.needs_review++;
      } else {
        // 没有可用英文摘要，用名称+来源推断
        skill.summary_zh = clamp(`${PREFIX} ${inferFromName(skill)}`);
        skill.summary_zh_quality = "needs_review";
        stats.needs_review++;
      }
      continue;
    }

    if (hasChinese(stripped)) {
      // 已是中文（或中英混合），保留内容，去掉 [译] 前缀
      if (raw.startsWith(PREFIX)) {
        skill.summary_zh = clamp(stripped);
      }
      delete skill.summary_zh_quality;
      stats.chinese_kept++;
      continue;
    }

    // 去掉 [译] 后全是英文：尝试生成中文摘要
    const zh = translateSummary(stripped);
    if (zh) {
      skill.summary_zh = clamp(`${PREFIX} ${zh}`);
      delete skill.summary_zh_quality;
      stats.english_translated++;
    } else {
      // 无法翻译，保留英文、去掉 [译]，标记待复核
      skill.summary_zh = clamp(stripped);
      skill.summary_zh_quality = "needs_review";
      stats.needs_review++;
    }
  }

  writeJson(SKILLS_PATH, skills);

  console.log("🧹 中文摘要清洗完成\n");
  console.log("📊 清洗统计:");
  console.log(`   总计: ${stats.total}`);
  console.log(`   清洗前垃圾摘要: ${stats.garbage_before}`);
  console.log(`   垃圾摘要已修复: ${stats.garbage_fixed}`);
  console.log(`   英文摘要已翻译为中文: ${stats.english_translated}`);
  console.log(`   已是中文并保留: ${stats.chinese_kept}`);
  console.log(`   仍需人工复核: ${stats.needs_review}`);
  console.log(`\n💾 已写回 ${SKILLS_PATH}`);
}

main();
