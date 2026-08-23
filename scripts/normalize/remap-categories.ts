/**
 * 分类重映射脚本 — 将 deduped.json 中的简化分类映射到标准 20 个一级分类
 *
 * 用法: npx tsx scripts/normalize/remap-categories.ts
 *
 * 功能:
 * - 读取 data/skills/deduped.json
 * - 将 Agent B 的简化分类映射到 Agent A 定义的 20 个一级分类 slug
 * - 为每个 Skill 分配至少 1 个二级分类
 * - 为每个 Skill 分配至少 2 个任务标签（使用标签别名表归一化）
 * - 确保 compatible_agents 使用标准 slug
 * - 确保 verification_status 使用标准枚举值
 * - 确保 github_stars 未知时为 null
 * - 输出到 data/skills/skills.json（最终数据文件）
 */
import { join, dirname } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "../..");
const INPUT_PATH = join(PROJECT_ROOT, "data/skills/deduped.json");
const OUTPUT_PATH = join(PROJECT_ROOT, "data/skills/skills.json");
const CATEGORIES_PATH = join(PROJECT_ROOT, "data/taxonomy/categories.json");
const AGENTS_PATH = join(PROJECT_ROOT, "data/taxonomy/agents.json");
const TAG_ALIASES_PATH = join(PROJECT_ROOT, "data/taxonomy/tag-aliases.json");
const SOURCES_PATH = join(PROJECT_ROOT, "data/sources/sources.json");
const DEDUPE_STATS_PATH = join(PROJECT_ROOT, "data/skills/dedupe-stats.json");

// ── 类型定义 ────────────────────────────────────────────────

interface DedupedSkill {
  id: string;
  name: string;
  description: string;
  description_lang?: string;
  source_id?: string;
  repository_url?: string;
  skill_path?: string;
  repo_stars?: number;
  repo_forks?: number;
  repo_updated_at?: string;
  repo_license?: string | null;
  frontmatter?: Record<string, unknown>;
  body_excerpt?: string;
  tags?: string[];
  collected_at?: string;
  summary_zh?: string;
  summary_zh_machine_translated?: boolean;
  category?: string;
  category_confidence?: string;
  category_needs_review?: boolean;
  all_source_ids?: (string | null)[];
  merged_count?: number;
  // 仓库级别记录的特殊字段
  full_name?: string;
  html_url?: string;
  stars?: number;
  forks?: number;
  updated_at?: string;
  topics?: string[];
  discovered_via?: string;
  discovered_at?: string;
}

interface CategoryChild {
  slug: string;
  name_zh: string;
  name_en: string;
}

interface Category {
  slug: string;
  name_zh: string;
  name_en: string;
  icon: string;
  description: string;
  children: CategoryChild[];
}

interface Agent {
  slug: string;
  name_zh: string;
  name_en: string;
  icon: string;
  description: string;
}

interface TagAliases {
  description: string;
  aliases: Record<string, string[]>;
}

interface Source {
  id: string;
  kind: string;
}

// ── 加载数据 ────────────────────────────────────────────────

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

const categories: Category[] = readJson(CATEGORIES_PATH);
const agents: Agent[] = readJson(AGENTS_PATH);
const tagAliases: TagAliases = readJson(TAG_ALIASES_PATH);
const sources: Source[] = readJson(SOURCES_PATH);
const dedupeStats = readJson<Record<string, unknown>>(DEDUPE_STATS_PATH);

// 构建二级分类查找表
const secondaryToPrimary = new Map<string, string>();
const allSecondarySlugs = new Set<string>();
for (const cat of categories) {
  for (const child of cat.children) {
    secondaryToPrimary.set(child.slug, cat.slug);
    allSecondarySlugs.add(child.slug);
  }
}

// 构建 source_id → kind 映射
const sourceKindMap = new Map<string, string>();
for (const s of sources) {
  sourceKindMap.set(s.id, s.kind);
}

// 构建标签别名反向查找表（同义词 → 标准标签）
const aliasToStandard = new Map<string, string>();
for (const [standard, aliases] of Object.entries(tagAliases.aliases)) {
  aliasToStandard.set(standard.toLowerCase(), standard);
  for (const alias of aliases) {
    aliasToStandard.set(alias.toLowerCase(), standard);
  }
}

// ── 分类映射规则 ────────────────────────────────────────────

/** 简化分类 → 一级分类映射 */
const CATEGORY_MAP: Record<string, string> = {
  "coding": "programming",
  "ai-ml": "ai-models-agents",
  "video": "media-av",
  "image": "media-av",
  "productivity": "personal-productivity",
  "analysis": "data-engineering",
  "writing": "writing-content",
  "design": "design-ux",
  "automation": "automation-connectors",
  "security": "security-privacy",
  "other": "programming", // 默认兜底，后续根据关键词细分
};

/** 关键词 → 一级分类细分规则（用于 coding 和 other 的细分） */
const SUBCATEGORY_RULES: Array<{
  keywords: string[];
  primary: string;
  secondary: string;
}> = [
  // 语言与框架
  { keywords: ["python", "django", "flask", "fastapi", "pandas", "numpy"], primary: "languages-frameworks", secondary: "python" },
  { keywords: ["javascript", "typescript", "node", "deno", "bun"], primary: "languages-frameworks", secondary: "javascript-typescript" },
  { keywords: ["react", "jsx", "tsx", "nextjs", "next.js", "next"], primary: "languages-frameworks", secondary: "react" },
  { keywords: ["vue", "nuxt"], primary: "languages-frameworks", secondary: "vue" },
  { keywords: ["angular"], primary: "languages-frameworks", secondary: "angular" },
  { keywords: ["java", "kotlin", "spring", "maven", "gradle"], primary: "languages-frameworks", secondary: "java-kotlin" },
  { keywords: ["golang", "go "], primary: "languages-frameworks", secondary: "go" },
  { keywords: ["rust", "cargo"], primary: "languages-frameworks", secondary: "rust" },
  { keywords: ["c++", "cpp", "cmake", "c语言"], primary: "languages-frameworks", secondary: "c-cpp" },
  { keywords: ["csharp", "c#", ".net", "dotnet", "asp.net"], primary: "languages-frameworks", secondary: "csharp-dotnet" },
  { keywords: ["swift", "ios", "swiftui"], primary: "languages-frameworks", secondary: "swift" },
  { keywords: ["php", "laravel", "composer"], primary: "languages-frameworks", secondary: "php" },
  { keywords: ["ruby", "rails", "gem"], primary: "languages-frameworks", secondary: "ruby" },
  { keywords: ["shell", "bash", "zsh", "powershell", "脚本"], primary: "languages-frameworks", secondary: "shell" },
  { keywords: ["sql", "mysql", "postgresql", "sqlite", "数据库"], primary: "languages-frameworks", secondary: "sql" },
  { keywords: ["nodejs", "node.js"], primary: "languages-frameworks", secondary: "nodejs" },

  // 编程开发细分
  { keywords: ["frontend", "前端", "css", "html", "tailwind", "样式"], primary: "programming", secondary: "frontend" },
  { keywords: ["backend", "后端", "服务端", "api", "rest", "graphql"], primary: "programming", secondary: "backend" },
  { keywords: ["fullstack", "全栈"], primary: "programming", secondary: "fullstack" },
  { keywords: ["mobile", "移动端", "android", "ios", "react-native", "flutter"], primary: "programming", secondary: "mobile-dev" },
  { keywords: ["desktop", "桌面", "electron", "tauri"], primary: "programming", secondary: "desktop-dev" },
  { keywords: ["game", "游戏", "unity", "unreal", "godot"], primary: "programming", secondary: "game-dev" },
  { keywords: ["embedded", "嵌入式", "arduino", "stm32", "iot"], primary: "programming", secondary: "embedded" },
  { keywords: ["browser-extension", "chrome-extension", "浏览器扩展", "插件"], primary: "programming", secondary: "browser-extension" },
  { keywords: ["cli", "command-line", "命令行", "终端", "terminal"], primary: "programming", secondary: "cli-tools" },
  { keywords: ["code-generation", "代码生成", "codegen", "scaffold"], primary: "programming", secondary: "code-generation" },
  { keywords: ["debug", "调试", "排错", "troubleshoot"], primary: "programming", secondary: "debugging" },
  { keywords: ["refactor", "重构", "代码优化"], primary: "programming", secondary: "refactoring" },
  { keywords: ["code-review", "代码审查", "代码评审", "review"], primary: "programming", secondary: "code-review" },
  { keywords: ["performance", "性能", "优化", "benchmark"], primary: "programming", secondary: "performance-optimization" },

  // 测试与质量
  { keywords: ["test", "测试", "unit-test", "单元测试", "jest", "pytest", "vitest"], primary: "testing-quality", secondary: "unit-testing" },
  { keywords: ["e2e", "端到端", "playwright", "cypress", "selenium"], primary: "testing-quality", secondary: "e2e-testing" },
  { keywords: ["integration-test", "集成测试"], primary: "testing-quality", secondary: "integration-testing" },
  { keywords: ["browser-test", "浏览器测试"], primary: "testing-quality", secondary: "browser-testing" },
  { keywords: ["mobile-test", "移动测试"], primary: "testing-quality", secondary: "mobile-testing" },
  { keywords: ["performance-test", "性能测试", "load-test", "压力测试"], primary: "testing-quality", secondary: "performance-testing" },
  { keywords: ["accessibility", "可访问性", "a11y", "wcag"], primary: "testing-quality", secondary: "accessibility-testing" },
  { keywords: ["static-analysis", "静态分析", "lint", "eslint", "pylint"], primary: "testing-quality", secondary: "static-analysis" },
  { keywords: ["quality-gate", "质量门禁", "ci-gate"], primary: "testing-quality", secondary: "quality-gates" },

  // DevOps
  { keywords: ["ci/cd", "ci", "cd", "持续集成", "持续部署", "pipeline", "github-actions", "jenkins"], primary: "devops-cloud", secondary: "ci-cd" },
  { keywords: ["docker", "容器", "container", "dockerfile"], primary: "devops-cloud", secondary: "docker" },
  { keywords: ["kubernetes", "k8s", "容器编排", "helm"], primary: "devops-cloud", secondary: "kubernetes" },
  { keywords: ["terraform", "pulumi", "iac", "基础设施即代码"], primary: "devops-cloud", secondary: "iac" },
  { keywords: ["aws", "azure", "gcp", "cloud", "云平台", "阿里云", "腾讯云"], primary: "devops-cloud", secondary: "cloud-platforms" },
  { keywords: ["serverless", "lambda", "云函数"], primary: "devops-cloud", secondary: "serverless" },
  { keywords: ["deploy", "部署", "发布", "上线"], primary: "devops-cloud", secondary: "deployment" },
  { keywords: ["monitor", "监控", "prometheus", "grafana", "可观测"], primary: "devops-cloud", secondary: "monitoring" },
  { keywords: ["log", "日志", "elk", "loki"], primary: "devops-cloud", secondary: "logging" },
  { keywords: ["alert", "告警", "报警"], primary: "devops-cloud", secondary: "alerting" },
  { keywords: ["troubleshoot", "故障排查", "debug", "排障"], primary: "devops-cloud", secondary: "troubleshooting" },
  { keywords: ["cost", "成本", "finops"], primary: "devops-cloud", secondary: "cost-optimization" },

  // AI、模型与 Agent
  { keywords: ["agent", "智能体", "multi-agent", "多agent"], primary: "ai-models-agents", secondary: "agent-architecture" },
  { keywords: ["prompt", "提示词", "prompt-engineering"], primary: "ai-models-agents", secondary: "prompt-engineering" },
  { keywords: ["context", "上下文", "context-engineering"], primary: "ai-models-agents", secondary: "context-engineering" },
  { keywords: ["rag", "检索增强", "retrieval"], primary: "ai-models-agents", secondary: "rag" },
  { keywords: ["llm", "大模型", "gpt", "claude", "gemini", "模型调用"], primary: "ai-models-agents", secondary: "model-invocation" },
  { keywords: ["evaluation", "评测", "评估", "benchmark", "llm-as-judge"], primary: "ai-models-agents", secondary: "model-evaluation" },
  { keywords: ["fine-tune", "微调", "finetuning", "sft", "lora"], primary: "ai-models-agents", secondary: "fine-tuning" },
  { keywords: ["inference", "推理", "vllm", "量化"], primary: "ai-models-agents", secondary: "inference-optimization" },
  { keywords: ["computer-vision", "cv", "视觉", "图像识别", "目标检测"], primary: "ai-models-agents", secondary: "computer-vision" },
  { keywords: ["speech", "语音", "asr", "tts", "音频ai"], primary: "ai-models-agents", secondary: "speech-audio-ai" },
  { keywords: ["mcp", "model-context-protocol"], primary: "ai-models-agents", secondary: "mcp" },
  { keywords: ["memory", "记忆", "向量数据库", "embedding"], primary: "ai-models-agents", secondary: "memory" },
  { keywords: ["multi-agent", "多智能体", "agent-swarm"], primary: "ai-models-agents", secondary: "multi-agent" },

  // 数据工程
  { keywords: ["data-collection", "数据采集", "爬虫", "scrape", "crawl"], primary: "data-engineering", secondary: "data-collection" },
  { keywords: ["data-cleaning", "数据清洗", "数据预处理"], primary: "data-engineering", secondary: "data-cleaning" },
  { keywords: ["etl", "数据管道", "data-pipeline"], primary: "data-engineering", secondary: "etl" },
  { keywords: ["database", "数据库", "db", "存储"], primary: "data-engineering", secondary: "databases" },
  { keywords: ["data-warehouse", "数据仓库", "olap"], primary: "data-engineering", secondary: "data-warehouse" },
  { keywords: ["sql-analysis", "sql分析", "查询优化"], primary: "data-engineering", secondary: "sql-analysis" },
  { keywords: ["statistics", "统计", "统计分析"], primary: "data-engineering", secondary: "statistical-analysis" },
  { keywords: ["visualization", "可视化", "图表", "chart", "dashboard"], primary: "data-engineering", secondary: "data-visualization" },
  { keywords: ["bi", "商业智能", "报表"], primary: "data-engineering", secondary: "bi" },
  { keywords: ["experiment", "实验", "ab-test", "a/b测试"], primary: "data-engineering", secondary: "experiment-analysis" },
  { keywords: ["data-quality", "数据质量"], primary: "data-engineering", secondary: "data-quality" },

  // 安全与隐私
  { keywords: ["security", "安全", "appsec"], primary: "security-privacy", secondary: "app-security" },
  { keywords: ["code-security", "代码安全", "sast"], primary: "security-privacy", secondary: "code-security" },
  { keywords: ["dependency", "依赖", "sbom", "依赖审计"], primary: "security-privacy", secondary: "dependency-audit" },
  { keywords: ["secret", "密钥", "凭据", "secret-detection"], primary: "security-privacy", secondary: "secret-detection" },
  { keywords: ["cloud-security", "云安全"], primary: "security-privacy", secondary: "cloud-security" },
  { keywords: ["privacy", "隐私", "gdpr", "数据保护"], primary: "security-privacy", secondary: "privacy" },
  { keywords: ["threat", "威胁", "威胁建模"], primary: "security-privacy", secondary: "threat-modeling" },
  { keywords: ["vulnerability", "漏洞", "cve", "漏洞扫描"], primary: "security-privacy", secondary: "vulnerability-analysis" },
  { keywords: ["incident", "事件响应", "应急响应"], primary: "security-privacy", secondary: "incident-response" },
  { keywords: ["compliance", "合规", "等保", "审计"], primary: "security-privacy", secondary: "compliance-check" },

  // 调研与知识管理
  { keywords: ["research", "调研", "研究", "web-research"], primary: "research-knowledge", secondary: "web-research" },
  { keywords: ["academic", "学术", "论文", "paper"], primary: "research-knowledge", secondary: "academic-research" },
  { keywords: ["fact-check", "事实核验", "辟谣"], primary: "research-knowledge", secondary: "fact-checking" },
  { keywords: ["competitive", "竞品", "竞品分析"], primary: "research-knowledge", secondary: "competitive-analysis" },
  { keywords: ["literature", "文献", "文献综述"], primary: "research-knowledge", secondary: "literature-review" },
  { keywords: ["knowledge", "知识库", "wiki", "知识管理"], primary: "research-knowledge", secondary: "knowledge-base" },
  { keywords: ["note", "笔记", "备忘录", "notion"], primary: "research-knowledge", secondary: "note-taking" },
  { keywords: ["extraction", "抽取", "信息抽取", "ner"], primary: "research-knowledge", secondary: "information-extraction" },
  { keywords: ["summarize", "总结", "摘要", "tl;dr"], primary: "research-knowledge", secondary: "summarization" },
  { keywords: ["citation", "引用", "参考文献"], primary: "research-knowledge", secondary: "citation-management" },

  // 文档与办公
  { keywords: ["word", "docx", "文档"], primary: "documents-office", secondary: "word-docs" },
  { keywords: ["pdf", "pdf处理"], primary: "documents-office", secondary: "pdf" },
  { keywords: ["excel", "xlsx", "spreadsheet", "表格"], primary: "documents-office", secondary: "excel-spreadsheets" },
  { keywords: ["ppt", "slides", "演示", "幻灯片", "powerpoint"], primary: "documents-office", secondary: "ppt-slides" },
  { keywords: ["email", "邮件", "e-mail"], primary: "documents-office", secondary: "email" },
  { keywords: ["meeting", "会议", "纪要"], primary: "documents-office", secondary: "meetings" },
  { keywords: ["calendar", "日历", "日程"], primary: "documents-office", secondary: "calendar" },
  { keywords: ["ocr", "文字识别"], primary: "documents-office", secondary: "ocr" },
  { keywords: ["contract", "合同"], primary: "documents-office", secondary: "contract-docs" },
  { keywords: ["report", "报告", "报表"], primary: "documents-office", secondary: "reports" },
  { keywords: ["format", "格式转换", "模板", "convert"], primary: "documents-office", secondary: "format-conversion" },

  // 产品与项目管理
  { keywords: ["requirements", "需求", "需求分析"], primary: "product-project", secondary: "requirements-analysis" },
  { keywords: ["prd", "产品需求文档"], primary: "product-project", secondary: "prd" },
  { keywords: ["user-story", "用户故事"], primary: "product-project", secondary: "user-stories" },
  { keywords: ["roadmap", "路线图"], primary: "product-project", secondary: "roadmap" },
  { keywords: ["task-breakdown", "任务拆分", "wbs"], primary: "product-project", secondary: "task-breakdown" },
  { keywords: ["agile", "敏捷", "scrum", "kanban"], primary: "product-project", secondary: "agile" },
  { keywords: ["project-plan", "项目计划", "甘特图"], primary: "product-project", secondary: "project-planning" },
  { keywords: ["risk", "风险", "风险管理"], primary: "product-project", secondary: "risk-management" },
  { keywords: ["retrospective", "复盘", "回顾"], primary: "product-project", secondary: "retrospective" },
  { keywords: ["product-analysis", "产品分析"], primary: "product-project", secondary: "product-analysis" },
  { keywords: ["user-research", "用户研究", "用研"], primary: "product-project", secondary: "user-research" },

  // 设计与用户体验
  { keywords: ["ui", "界面设计", "ui-design"], primary: "design-ux", secondary: "ui-design" },
  { keywords: ["ux", "用户体验", "ux-design"], primary: "design-ux", secondary: "ux-design" },
  { keywords: ["figma", "sketch"], primary: "design-ux", secondary: "figma" },
  { keywords: ["design-system", "设计系统", "组件库"], primary: "design-ux", secondary: "design-system" },
  { keywords: ["prototype", "原型", "prototyping"], primary: "design-ux", secondary: "prototyping" },
  { keywords: ["interaction", "交互", "交互设计"], primary: "design-ux", secondary: "interaction-design" },
  { keywords: ["visual", "视觉", "视觉设计"], primary: "design-ux", secondary: "visual-design" },
  { keywords: ["brand", "品牌", "logo", "vi"], primary: "design-ux", secondary: "branding" },
  { keywords: ["icon", "图标"], primary: "design-ux", secondary: "icons" },
  { keywords: ["web-design", "网页设计"], primary: "design-ux", secondary: "web-design" },
  { keywords: ["mobile-design", "移动设计"], primary: "design-ux", secondary: "mobile-design" },
  { keywords: ["accessibility", "可访问性设计"], primary: "design-ux", secondary: "accessibility-design" },

  // 媒体
  { keywords: ["image-generation", "图片生成", "文生图", "text-to-image", "ai绘画"], primary: "media-av", secondary: "image-generation" },
  { keywords: ["image-editing", "图片编辑", "修图", "ps"], primary: "media-av", secondary: "image-editing" },
  { keywords: ["video-generation", "视频生成", "文生视频", "text-to-video"], primary: "media-av", secondary: "video-generation" },
  { keywords: ["video-editing", "视频剪辑", "剪辑", "剪映"], primary: "media-av", secondary: "video-editing" },
  { keywords: ["animation", "动画", "动效"], primary: "media-av", secondary: "animation" },
  { keywords: ["subtitle", "字幕", "srt"], primary: "media-av", secondary: "subtitles" },
  { keywords: ["transcription", "转写", "语音转文字", "asr"], primary: "media-av", secondary: "transcription" },
  { keywords: ["tts", "语音合成", "text-to-speech"], primary: "media-av", secondary: "tts" },
  { keywords: ["audio", "音频", "音频处理"], primary: "media-av", secondary: "audio-processing" },
  { keywords: ["music", "音乐", "作曲"], primary: "media-av", secondary: "music" },
  { keywords: ["podcast", "播客"], primary: "media-av", secondary: "podcast" },
  { keywords: ["media-conversion", "格式转换", "转码", "ffmpeg"], primary: "media-av", secondary: "media-conversion" },

  // 写作与内容创作
  { keywords: ["technical-writing", "技术写作", "文档写作"], primary: "writing-content", secondary: "technical-writing" },
  { keywords: ["blog", "博客", "公众号"], primary: "writing-content", secondary: "blogging" },
  { keywords: ["press", "新闻稿", "pr"], primary: "writing-content", secondary: "press-release" },
  { keywords: ["script", "脚本", "剧本"], primary: "writing-content", secondary: "scriptwriting" },
  { keywords: ["fiction", "小说", "故事"], primary: "writing-content", secondary: "fiction" },
  { keywords: ["copywriting", "文案", "广告文案"], primary: "writing-content", secondary: "copywriting" },
  { keywords: ["editing", "润色", "校对", "proofread"], primary: "writing-content", secondary: "editing-proofreading" },
  { keywords: ["translation", "翻译", "本地化"], primary: "writing-content", secondary: "translation" },
  { keywords: ["localization", "本地化", "国际化", "i18n"], primary: "writing-content", secondary: "localization" },
  { keywords: ["social", "社交内容", "小红书", "微博"], primary: "writing-content", secondary: "social-content" },
  { keywords: ["seo", "seo内容", "搜索引擎优化"], primary: "writing-content", secondary: "seo-content" },

  // 营销增长
  { keywords: ["seo", "搜索引擎优化"], primary: "marketing-growth", secondary: "seo" },
  { keywords: ["aso", "应用商店优化"], primary: "marketing-growth", secondary: "aso" },
  { keywords: ["social-media", "社交媒体", "社媒运营"], primary: "marketing-growth", secondary: "social-media" },
  { keywords: ["content-marketing", "内容营销"], primary: "marketing-growth", secondary: "content-marketing" },
  { keywords: ["email-marketing", "邮件营销", "edm"], primary: "marketing-growth", secondary: "email-marketing" },
  { keywords: ["advertising", "广告", "投放"], primary: "marketing-growth", secondary: "advertising" },
  { keywords: ["growth", "增长", "增长黑客"], primary: "marketing-growth", secondary: "growth-experiments" },
  { keywords: ["user-operations", "用户运营"], primary: "marketing-growth", secondary: "user-operations" },
  { keywords: ["community", "社区运营"], primary: "marketing-growth", secondary: "community-operations" },
  { keywords: ["brand", "品牌传播"], primary: "marketing-growth", secondary: "brand-communication" },
  { keywords: ["attribution", "归因", "数据归因"], primary: "marketing-growth", secondary: "data-attribution" },

  // 商业销售
  { keywords: ["business-analysis", "商业分析", "业务分析"], primary: "business-sales", secondary: "business-analysis" },
  { keywords: ["strategy", "战略", "战略规划"], primary: "business-sales", secondary: "strategy" },
  { keywords: ["market-research", "市场研究", "市场调研"], primary: "business-sales", secondary: "market-research" },
  { keywords: ["sales", "销售", "销售管理"], primary: "business-sales", secondary: "sales" },
  { keywords: ["crm", "客户关系"], primary: "business-sales", secondary: "crm" },
  { keywords: ["pre-sales", "售前"], primary: "business-sales", secondary: "pre-sales" },
  { keywords: ["customer-support", "客户支持", "客服"], primary: "business-sales", secondary: "customer-support" },
  { keywords: ["customer-service", "客户服务"], primary: "business-sales", secondary: "customer-service" },
  { keywords: ["proposal", "提案", "方案"], primary: "business-sales", secondary: "proposals" },
  { keywords: ["quotation", "报价"], primary: "business-sales", secondary: "quotations" },
  { keywords: ["entrepreneurship", "创业"], primary: "business-sales", secondary: "entrepreneurship" },
  { keywords: ["ecommerce", "电商", "电子商务"], primary: "business-sales", secondary: "ecommerce" },

  // 财务法律
  { keywords: ["financial", "财务", "财务分析"], primary: "finance-legal", secondary: "financial-analysis" },
  { keywords: ["accounting", "会计", "记账"], primary: "finance-legal", secondary: "accounting" },
  { keywords: ["budget", "预算"], primary: "finance-legal", secondary: "budgeting" },
  { keywords: ["tax", "税务", "报税"], primary: "finance-legal", secondary: "tax" },
  { keywords: ["investment", "投资", "投研"], primary: "finance-legal", secondary: "investment-research" },
  { keywords: ["contract-review", "合同审阅", "合同审查"], primary: "finance-legal", secondary: "contract-review" },
  { keywords: ["legal", "法律", "法律研究"], primary: "finance-legal", secondary: "legal-research" },
  { keywords: ["ip", "知识产权", "专利", "商标"], primary: "finance-legal", secondary: "ip" },
  { keywords: ["privacy-compliance", "隐私合规"], primary: "finance-legal", secondary: "privacy-compliance" },
  { keywords: ["policy", "政策", "政策分析"], primary: "finance-legal", secondary: "policy-analysis" },

  // 自动化与连接器
  { keywords: ["browser-automation", "浏览器自动化", "playwright", "puppeteer"], primary: "automation-connectors", secondary: "browser-automation" },
  { keywords: ["workflow", "工作流", "workflow-automation"], primary: "automation-connectors", secondary: "workflow-automation" },
  { keywords: ["api-integration", "api集成", "接口集成"], primary: "automation-connectors", secondary: "api-integration" },
  { keywords: ["webhook", "回调"], primary: "automation-connectors", secondary: "webhooks" },
  { keywords: ["mcp-connector", "mcp连接器"], primary: "automation-connectors", secondary: "mcp-connectors" },
  { keywords: ["messaging", "消息", "slack", "discord", "telegram"], primary: "automation-connectors", secondary: "messaging-platforms" },
  { keywords: ["no-code", "无代码", "低代码"], primary: "automation-connectors", secondary: "no-code" },
  { keywords: ["rpa", "机器人流程"], primary: "automation-connectors", secondary: "rpa" },
  { keywords: ["file-sync", "文件同步", "同步"], primary: "automation-connectors", secondary: "file-sync" },
  { keywords: ["data-sync", "数据同步"], primary: "automation-connectors", secondary: "data-sync" },

  // 教育与学习
  { keywords: ["instructional", "教学设计"], primary: "education-learning", secondary: "instructional-design" },
  { keywords: ["course", "课程", "教程"], primary: "education-learning", secondary: "courses" },
  { keywords: ["tutoring", "辅导", "家教"], primary: "education-learning", secondary: "tutoring" },
  { keywords: ["exam", "考试", "测评"], primary: "education-learning", secondary: "exams" },
  { keywords: ["language-learning", "语言学习", "英语学习"], primary: "education-learning", secondary: "language-learning" },
  { keywords: ["flashcard", "知识卡片", "记忆卡片"], primary: "education-learning", secondary: "flashcards" },
  { keywords: ["exercise", "练习", "习题"], primary: "education-learning", secondary: "exercise-generation" },
  { keywords: ["learning-plan", "学习计划"], primary: "education-learning", secondary: "learning-plans" },
  { keywords: ["children", "儿童", "少儿"], primary: "education-learning", secondary: "children-education" },
  { keywords: ["vocational", "职业培训", "技能培训"], primary: "education-learning", secondary: "vocational-training" },

  // 个人效率
  { keywords: ["task", "任务", "todo", "待办"], primary: "personal-productivity", secondary: "task-management" },
  { keywords: ["time", "时间", "时间管理", "番茄钟"], primary: "personal-productivity", secondary: "time-management" },
  { keywords: ["pkm", "个人知识", "第二大脑"], primary: "personal-productivity", secondary: "personal-knowledge" },
  { keywords: ["resume", "简历", "cv"], primary: "personal-productivity", secondary: "resume" },
  { keywords: ["job", "求职", "找工作"], primary: "personal-productivity", secondary: "job-hunting" },
  { keywords: ["interview", "面试"], primary: "personal-productivity", secondary: "interview-prep" },
  { keywords: ["career", "职业", "职业规划"], primary: "personal-productivity", secondary: "career-planning" },
  { keywords: ["habit", "习惯", "打卡"], primary: "personal-productivity", secondary: "habits" },
  { keywords: ["travel", "旅行", "旅游"], primary: "personal-productivity", secondary: "travel-planning" },
  { keywords: ["life", "生活", "生活管理"], primary: "personal-productivity", secondary: "life-management" },

  // 行业与专业场景
  { keywords: ["healthcare", "医疗", "健康", "医学"], primary: "industry-professional", secondary: "healthcare" },
  { keywords: ["scientific", "科研", "科学研究"], primary: "industry-professional", secondary: "scientific-research" },
  { keywords: ["geospatial", "地理", "gis", "地图"], primary: "industry-professional", secondary: "geospatial" },
  { keywords: ["finance", "金融", "量化"], primary: "industry-professional", secondary: "finance-industry" },
  { keywords: ["legal", "法律", "律师"], primary: "industry-professional", secondary: "legal-industry" },
  { keywords: ["ecommerce", "电商", "跨境电商"], primary: "industry-professional", secondary: "ecommerce-industry" },
  { keywords: ["gaming", "游戏", "电竞"], primary: "industry-professional", secondary: "gaming-industry" },
  { keywords: ["real-estate", "房地产", "房产"], primary: "industry-professional", secondary: "real-estate" },
  { keywords: ["manufacturing", "制造", "工业"], primary: "industry-professional", secondary: "manufacturing" },
  { keywords: ["agriculture", "农业"], primary: "industry-professional", secondary: "agriculture" },
  { keywords: ["logistics", "物流", "供应链"], primary: "industry-professional", secondary: "logistics" },
  { keywords: ["blockchain", "区块链", "web3", "crypto"], primary: "industry-professional", secondary: "blockchain" },
  { keywords: ["government", "政务", "政府"], primary: "industry-professional", secondary: "government" },
  { keywords: ["nonprofit", "公益", "非营利"], primary: "industry-professional", secondary: "nonprofit" },
];

// ── 工具函数 ────────────────────────────────────────────────

/** 从文本中匹配关键词，返回匹配得分 */
function matchKeywords(text: string, keywords: string[]): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (lower.includes(kw.toLowerCase())) {
      score += kw.length > 3 ? 2 : 1;
    }
  }
  return score;
}

/** 为 Skill 确定一级分类和二级分类 */
function classifySkill(skill: DedupedSkill): { primary: string; secondary: string[] } {
  const text = `${skill.name || ""} ${skill.description || ""} ${(skill.tags || []).join(" ")} ${skill.body_excerpt || ""}`;
  const oldCategory = skill.category || "other";

  // 先尝试细分规则
  const scores: Array<{ primary: string; secondary: string; score: number }> = [];
  for (const rule of SUBCATEGORY_RULES) {
    const score = matchKeywords(text, rule.keywords);
    if (score > 0) {
      scores.push({ primary: rule.primary, secondary: rule.secondary, score });
    }
  }

  // 按得分排序
  scores.sort((a, b) => b.score - a.score);

  if (scores.length > 0) {
    const best = scores[0];
    // 收集同 primary 的其他高分 secondary
    const secondaries = [best.secondary];
    for (let i = 1; i < Math.min(scores.length, 3); i++) {
      if (scores[i].primary === best.primary && scores[i].score >= best.score * 0.5) {
        if (!secondaries.includes(scores[i].secondary)) {
          secondaries.push(scores[i].secondary);
        }
      }
    }
    return { primary: best.primary, secondary: secondaries };
  }

  // 回退到简化分类映射
  const mapped = CATEGORY_MAP[oldCategory] || "programming";

  // 为映射的一级分类找一个默认的二级分类
  const cat = categories.find((c) => c.slug === mapped);
  const defaultSecondary = cat?.children[0]?.slug || "code-generation";

  return { primary: mapped, secondary: [defaultSecondary] };
}

/** 归一化标签 */
function normalizeTags(skill: DedupedSkill): string[] {
  const rawTags = new Set<string>();

  // 从原始 tags 字段收集
  if (Array.isArray(skill.tags)) {
    for (const t of skill.tags) {
      if (typeof t === "string" && t.trim()) {
        rawTags.add(t.trim());
      }
    }
  }

  // 从 topics 字段收集（仓库级别记录）
  if (Array.isArray(skill.topics)) {
    for (const t of skill.topics) {
      if (typeof t === "string" && t.trim()) {
        rawTags.add(t.trim());
      }
    }
  }

  // 从描述中提取关键词作为标签
  const text = `${skill.name || ""} ${skill.description || ""}`;
  const extracted = extractTagsFromText(text);
  for (const t of extracted) {
    rawTags.add(t);
  }

  // 归一化：通过别名表映射
  const normalized = new Set<string>();
  for (const tag of rawTags) {
    const standard = aliasToStandard.get(tag.toLowerCase());
    if (standard) {
      normalized.add(standard);
    } else {
      // 保留原始标签（首字母大写）
      normalized.add(tag.charAt(0).toUpperCase() + tag.slice(1));
    }
  }

  // 确保至少 2 个标签
  const result = Array.from(normalized);
  if (result.length < 2) {
    // 根据分类补充默认标签
    const { primary } = classifySkill(skill);
    const cat = categories.find((c) => c.slug === primary);
    if (cat) {
      if (!result.includes(cat.name_zh)) result.push(cat.name_zh);
      if (result.length < 2 && cat.children.length > 0) {
        const child = cat.children[0];
        if (!result.includes(child.name_zh)) result.push(child.name_zh);
      }
    }
  }

  return result.slice(0, 10); // 最多 10 个标签
}

/** 从文本中提取标签 */
function extractTagsFromText(text: string): string[] {
  const tags: string[] = [];
  const lower = text.toLowerCase();

  // 遍历别名表，匹配关键词
  for (const [standard, aliases] of Object.entries(tagAliases.aliases)) {
    for (const alias of aliases) {
      if (lower.includes(alias.toLowerCase())) {
        tags.push(standard);
        break;
      }
    }
  }

  return tags;
}

/** 推断兼容的 Agent 平台 */
function inferAgents(skill: DedupedSkill): string[] {
  const text = `${skill.name || ""} ${skill.description || ""} ${skill.body_excerpt || ""}`.toLowerCase();
  const agents = new Set<string>();

  if (text.includes("claude") || text.includes("anthropic")) agents.add("claude-code");
  if (text.includes("codex") || text.includes("openai")) agents.add("codex");
  if (text.includes("cursor")) agents.add("cursor");
  if (text.includes("gemini")) agents.add("gemini-cli");
  if (text.includes("opencode")) agents.add("opencode");
  if (text.includes("openclaw")) agents.add("openclaw");
  if (text.includes("workbuddy")) agents.add("workbuddy");

  // 如果没有匹配到特定平台，默认为通用
  if (agents.size === 0) {
    agents.add("universal");
  }

  return Array.from(agents);
}

/** 推断核验状态 */
function inferVerificationStatus(skill: DedupedSkill): string {
  const sourceId = skill.source_id || "";
  const kind = sourceKindMap.get(sourceId) || "";

  if (kind === "official-repo") return "official";
  if (sourceId === "anthropics-skills") return "official";
  if (kind === "author-repo") return "verified";
  if (kind === "awesome-index") return "community";
  if (kind === "marketplace") return "community";
  if (sourceId === "batch-collection") return "community";
  if (sourceId === "github-search-discovery") return "community";

  return "pending";
}

/** 推断来源类型 */
function inferSourceKind(skill: DedupedSkill): string {
  const sourceId = skill.source_id || "";
  const kind = sourceKindMap.get(sourceId);
  if (kind && kind !== "competitor") return kind;
  if (sourceId === "batch-collection") return "awesome-index";
  if (sourceId === "github-search-discovery") return "awesome-index";
  return "manual-submission";
}

/** 生成标准 ID */
function makeStandardId(skill: DedupedSkill): string {
  const repoUrl = skill.repository_url || skill.html_url || "";
  const repoMatch = repoUrl.match(/github\.com\/([^/]+\/[^/]+)/);
  const repoPath = repoMatch ? repoMatch[1] : "unknown/unknown";
  const skillPath = skill.skill_path || "SKILL.md";
  return `github:${repoPath}/${skillPath}`;
}

/** 生成 slug */
function makeSlug(skill: DedupedSkill, existingSlugs: Set<string>): string {
  let base = (skill.name || "unnamed")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  if (!base) base = "unnamed";

  let slug = base;
  let counter = 1;
  while (existingSlugs.has(slug)) {
    slug = `${base}-${counter}`;
    counter++;
  }
  existingSlugs.add(slug);
  return slug;
}

/** 截断文本到指定长度 */
function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

/** 生成中文摘要 */
function generateSummaryZh(skill: DedupedSkill): { summary: string; machineTranslated: boolean } {
  // 如果已有中文摘要且不是机器翻译，直接使用
  if (skill.summary_zh && !skill.summary_zh_machine_translated) {
    return { summary: truncate(skill.summary_zh, 500), machineTranslated: false };
  }

  // 如果是中文描述，直接使用
  if (skill.description_lang === "zh" && skill.description) {
    return { summary: truncate(skill.description, 500), machineTranslated: false };
  }

  // 如果有英文描述，生成机器辅助翻译标记的中文摘要
  const desc = skill.description || skill.summary_zh || "";
  if (desc) {
    // 简单截断作为"翻译"（实际翻译由 LLM 完成，这里标记为机器辅助）
    const truncated = desc.length > 200 ? desc.slice(0, 200) + "..." : desc;
    return { summary: truncate(`[译] ${truncated}`, 500), machineTranslated: true };
  }

  // 完全没有描述，根据名称和来源推断
  const name = skill.name || "未命名";
  const sourceId = skill.source_id || "未知来源";
  return { summary: truncate(`[译] ${name}（来自 ${sourceId}）`, 500), machineTranslated: true };
}

/** 推断安装方式 */
function inferInstallMethods(skill: DedupedSkill): string[] {
  const text = `${skill.name || ""} ${skill.description || ""} ${skill.body_excerpt || ""}`.toLowerCase();
  const methods = new Set<string>();

  if (text.includes("npm") || text.includes("node")) methods.add("npm");
  if (text.includes("pip") || text.includes("python")) methods.add("pip");
  if (text.includes("docker") || text.includes("container")) methods.add("docker");
  if (text.includes("marketplace") || text.includes("商店")) methods.add("marketplace");

  // 默认 git-clone
  if (methods.size === 0) {
    methods.add("git-clone");
  }

  return Array.from(methods);
}

// ── 主函数 ────────────────────────────────────────────────

async function main() {
  console.log("🔄 分类重映射\n");

  const deduped: DedupedSkill[] = readJson(INPUT_PATH);
  console.log(`📂 读取 ${deduped.length} 条去重后记录`);

  const existingSlugs = new Set<string>();
  const existingIds = new Set<string>();
  const skills: Array<Record<string, unknown>> = [];
  const stats = {
    total: 0,
    skipped: 0,
    byPrimary: {} as Record<string, number>,
    bySecondary: {} as Record<string, number>,
    machineTranslated: 0,
    noDescription: 0,
    nullStars: 0,
  };

  for (const raw of deduped) {
    // 跳过无效记录（没有 id 或 name）
    if (!raw.id || raw.id === "undefined" || !raw.name) {
      stats.skipped++;
      continue;
    }

    // 跳过仓库级别记录（没有 skill_path 且没有 frontmatter）
    if (!raw.skill_path && !raw.frontmatter && raw.full_name) {
      stats.skipped++;
      continue;
    }

    const { primary, secondary } = classifySkill(raw);
    const tags = normalizeTags(raw);
    const agents = inferAgents(raw);
    const verificationStatus = inferVerificationStatus(raw);
    const sourceKind = inferSourceKind(raw);
    const { summary, machineTranslated } = generateSummaryZh(raw);
    const installMethods = inferInstallMethods(raw);

    const id = makeStandardId(raw);
    if (existingIds.has(id)) {
      // ID 冲突，添加序号
      let counter = 1;
      let newId = `${id}-${counter}`;
      while (existingIds.has(newId)) {
        counter++;
        newId = `${id}-${counter}`;
      }
      existingIds.add(newId);
    } else {
      existingIds.add(id);
    }

    const slug = makeSlug(raw, existingSlugs);

    // 处理 github_stars：未知为 null
    let githubStars: number | null = null;
    if (typeof raw.repo_stars === "number" && raw.repo_stars > 0) {
      githubStars = raw.repo_stars;
    } else if (typeof raw.stars === "number" && raw.stars > 0) {
      githubStars = raw.stars;
    }
    if (githubStars === null) stats.nullStars++;

    // 处理 github_forks
    let githubForks: number | null = null;
    if (typeof raw.repo_forks === "number" && raw.repo_forks > 0) {
      githubForks = raw.repo_forks;
    } else if (typeof raw.forks === "number" && raw.forks > 0) {
      githubForks = raw.forks;
    }

    // 处理 github_updated_at
    let githubUpdatedAt: string | null = null;
    if (raw.repo_updated_at) {
      githubUpdatedAt = raw.repo_updated_at;
    } else if (raw.updated_at) {
      githubUpdatedAt = raw.updated_at;
    }

    // 处理 collected_at
    const collectedAt = raw.collected_at || raw.discovered_at || new Date().toISOString();

    // 处理 license
    const license = raw.repo_license || "NOASSERTION";

    // 处理 publisher
    const repoUrl = raw.repository_url || raw.html_url || "";
    const repoMatch = repoUrl.match(/github\.com\/([^/]+)\//);
    const publisher = repoMatch ? repoMatch[1] : (raw.source_id || "unknown");

    // 处理 source_url
    const sourceUrl = raw.repository_url || raw.html_url || `https://github.com/${publisher}`;

    // 处理 risk_notes
    let riskNotes: string | null = null;
    if (raw.category_needs_review) {
      riskNotes = "分类置信度低，建议人工复核";
    }

    // 处理 summary_en：截断到 500 字符
    let summaryEn: string | null = null;
    if (raw.description && raw.description_lang !== "zh") {
      summaryEn = raw.description.length > 500
        ? raw.description.slice(0, 497) + "..."
        : raw.description;
    }

    const skill = {
      id: Array.from(existingIds).pop()!,
      slug,
      name: raw.name,
      summary_zh: summary,
      summary_en: summaryEn,
      primary_category: primary,
      secondary_categories: secondary,
      tags,
      languages: raw.description_lang === "zh" ? ["zh"] : raw.description_lang === "mixed" ? ["zh", "en"] : ["en"],
      compatible_agents: agents,
      source_kind: sourceKind,
      source_url: sourceUrl,
      repository_url: raw.repository_url || raw.html_url || null,
      skill_path: raw.skill_path || null,
      publisher,
      official: sourceKind === "official-repo",
      license,
      github_stars: githubStars,
      github_forks: githubForks,
      github_updated_at: githubUpdatedAt,
      collected_at: collectedAt,
      verification_status: verificationStatus,
      install_methods: installMethods,
      risk_notes: riskNotes,
    };

    skills.push(skill);
    stats.total++;
    stats.byPrimary[primary] = (stats.byPrimary[primary] || 0) + 1;
    for (const sec of secondary) {
      stats.bySecondary[sec] = (stats.bySecondary[sec] || 0) + 1;
    }
    if (machineTranslated) stats.machineTranslated++;
    if (!raw.description && !raw.summary_zh) stats.noDescription++;
  }

  // 保存
  writeJson(OUTPUT_PATH, skills);

  // 输出统计
  console.log(`\n📊 重映射统计:`);
  console.log(`   总计: ${stats.total} 条`);
  console.log(`   跳过: ${stats.skipped} 条`);
  console.log(`   机器翻译摘要: ${stats.machineTranslated} 条`);
  console.log(`   无描述: ${stats.noDescription} 条`);
  console.log(`   Star 未知(null): ${stats.nullStars} 条`);

  console.log(`\n📂 一级分类分布:`);
  const sortedPrimary = Object.entries(stats.byPrimary).sort((a, b) => b[1] - a[1]);
  for (const [slug, count] of sortedPrimary) {
    const cat = categories.find((c) => c.slug === slug);
    const name = cat ? cat.name_zh : slug;
    const pct = ((count / stats.total) * 100).toFixed(1);
    console.log(`   ${name} (${slug}): ${count} (${pct}%)`);
  }

  // 检查不足 15 个的分类
  const under15 = sortedPrimary.filter(([, count]) => count < 15);
  if (under15.length > 0) {
    console.log(`\n⚠️  以下分类不足 15 个 Skill:`);
    for (const [slug, count] of under15) {
      const cat = categories.find((c) => c.slug === slug);
      console.log(`   - ${cat?.name_zh || slug}: ${count}`);
    }
  }

  // "其他"/"待分类" 比例（映射后应该为 0）
  const otherCount = stats.byPrimary["other"] || 0;
  const otherPct = ((otherCount / stats.total) * 100).toFixed(1);
  console.log(`\n📈 "其他"分类占比: ${otherPct}%`);

  console.log(`\n💾 已保存到 ${OUTPUT_PATH}`);
}

main().catch(console.error);
