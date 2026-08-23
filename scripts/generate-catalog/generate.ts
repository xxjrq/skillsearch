/**
 * Markdown 目录生成脚本
 *
 * 用法: npx tsx scripts/generate-catalog/generate.ts
 *
 * 功能:
 * - 从 data/skills/skills.json 和 data/taxonomy/categories.json 生成:
 *   a) catalog/README.md - 分类索引页
 *   b) catalog/categories/<slug>.md - 每个一级分类的详细 Markdown
 *   c) 更新 README.md - 项目主 README
 * - 所有生成文件头部加 <!-- 由脚本生成，请勿手改 --> 标记
 */
import { join, dirname } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "../..");
const SKILLS_PATH = join(PROJECT_ROOT, "data/skills/skills.json");
const CATEGORIES_PATH = join(PROJECT_ROOT, "data/taxonomy/categories.json");
const AGENTS_PATH = join(PROJECT_ROOT, "data/taxonomy/agents.json");
const CATALOG_DIR = join(PROJECT_ROOT, "catalog");
const CATALOG_CATEGORIES_DIR = join(CATALOG_DIR, "categories");
const README_PATH = join(PROJECT_ROOT, "README.md");
const SOURCES_PATH = join(PROJECT_ROOT, "data/sources/sources.json");

const SITE_URL = "https://xxjrq.github.io/skillsearch";
const GITHUB_REPO_URL = "https://github.com/xxjrq/skillsearch";

// ── 类型定义 ────────────────────────────────────────────────

interface Skill {
  id: string;
  slug: string;
  name: string;
  summary_zh: string;
  summary_en: string | null;
  primary_category: string;
  secondary_categories: string[];
  tags: string[];
  languages: string[];
  compatible_agents: string[];
  source_kind: string;
  source_url: string;
  repository_url: string | null;
  skill_path: string | null;
  publisher: string;
  official: boolean;
  license: string;
  github_stars: number | null;
  github_forks: number | null;
  github_updated_at: string | null;
  collected_at: string;
  verification_status: string;
  install_methods: string[];
  risk_notes: string | null;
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

interface Source {
  id: string;
  name: string;
  url: string;
  kind: string;
  description_zh?: string;
}

// ── 工具函数 ────────────────────────────────────────────────

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function writeText(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf-8");
}

function formatDate(iso: string): string {
  return iso.slice(0, 10);
}

function formatStars(stars: number | null): string {
  if (stars === null) return "无 GitHub";
  if (stars >= 1000) return `${(stars / 1000).toFixed(1)}k`;
  return String(stars);
}

function agentNames(agents: Agent[], slugs: string[]): string {
  return slugs
    .map((s) => {
      const a = agents.find((a) => a.slug === s);
      return a ? a.name_zh : s;
    })
    .join("、");
}

function verificationBadge(status: string): string {
  const map: Record<string, string> = {
    official: "✅ 官方",
    verified: "✓ 已人工核验",
    "metadata-complete": "📋 元数据完整",
    community: "👥 社区",
    pending: "⏳ 待核验",
    incomplete: "⚠️ 不完整",
    unmaintained: "🚫 停更",
  };
  return map[status] || status;
}

// ── 生成函数 ────────────────────────────────────────────────

/** 生成 catalog/README.md */
function generateCatalogReadme(
  categories: Category[],
  skills: Skill[],
  agents: Agent[],
  sources: Source[]
): string {
  const now = new Date().toISOString().slice(0, 10);
  const totalSkills = skills.length;
  const totalSecondary = categories.reduce((sum, c) => sum + c.children.length, 0);

  // 统计每个一级分类的数量
  const countByPrimary = new Map<string, number>();
  for (const s of skills) {
    countByPrimary.set(s.primary_category, (countByPrimary.get(s.primary_category) || 0) + 1);
  }

  // 按数量降序排列
  const sortedCategories = [...categories].sort(
    (a, b) => (countByPrimary.get(b.slug) || 0) - (countByPrimary.get(a.slug) || 0)
  );

  let md = `<!-- 由脚本生成，请勿手改 -->
# SkillSearch 分类目录

> 中文优先的 Agent Skill 导航站
>
> 收录 **${totalSkills}** 个 Skill · **${categories.length}** 个一级分类 · **${totalSecondary}** 个二级分类 · **${sources.length}** 个数据源 · 更新于 ${now}

---

## 分类索引

| 分类 | 数量 | 描述 |
|------|------|------|
`;

  for (const cat of sortedCategories) {
    const count = countByPrimary.get(cat.slug) || 0;
    md += `| [${cat.name_zh}](./categories/${cat.slug}.md) | ${count} | ${cat.description} |\n`;
  }

  md += `
---

## 数据来源

`;

  for (const src of sources) {
    const label = src.name || src.id;
    const desc = src.description_zh || src.kind;
    md += `- [${label}](${src.url}) — ${desc}\n`;
  }

  md += `
---

## 许可

- 代码: [MIT](../LICENSE)
- 内容: [CC BY 4.0](../LICENSE-CONTENT)
`;

  return md;
}

/** 生成单个分类的 Markdown */
function generateCategoryMarkdown(
  category: Category,
  skills: Skill[],
  agents: Agent[]
): string {
  const now = new Date().toISOString().slice(0, 10);

  // 按二级分类分组
  const bySecondary = new Map<string, Skill[]>();
  for (const skill of skills) {
    for (const sec of skill.secondary_categories) {
      if (!bySecondary.has(sec)) {
        bySecondary.set(sec, []);
      }
      bySecondary.get(sec)!.push(skill);
    }
  }

  // 按 Star 降序排列
  const sortByStars = (a: Skill, b: Skill) => {
    const sa = a.github_stars ?? -1;
    const sb = b.github_stars ?? -1;
    return sb - sa;
  };

  let md = `<!-- 由脚本生成，请勿手改 -->
# ${category.name_zh} (${category.name_en})

> ${category.description}
>
> 共 **${skills.length}** 个 Skill · 更新于 ${now}

---

`;

  // 按二级分类输出
  for (const child of category.children) {
    const childSkills = bySecondary.get(child.slug) || [];
    if (childSkills.length === 0) continue;

    childSkills.sort(sortByStars);

    md += `## ${child.name_zh} (${child.name_en})\n\n`;

    for (const skill of childSkills) {
      const stars = formatStars(skill.github_stars);
      const agentList = agentNames(agents, skill.compatible_agents);
      const badge = verificationBadge(skill.verification_status);
      const repoLink = skill.repository_url ? `[GitHub](${skill.repository_url})` : "无 GitHub";

      md += `### [${skill.name}](${skill.source_url})\n\n`;
      md += `- **简介**: ${skill.summary_zh}\n`;
      md += `- **兼容 Agent**: ${agentList}\n`;
      md += `- **来源**: ${repoLink}\n`;
      md += `- **Star**: ${stars}\n`;
      md += `- **状态**: ${badge}\n`;
      if (skill.risk_notes) {
        md += `- **注意**: ${skill.risk_notes}\n`;
      }
      md += `\n`;
    }
  }

  return md;
}

/** 生成项目主 README.md */
function generateMainReadme(
  categories: Category[],
  skills: Skill[],
  agents: Agent[],
  sources: Source[]
): string {
  const now = new Date().toISOString().slice(0, 10);
  const totalSkills = skills.length;
  const totalSecondary = categories.reduce((sum, c) => sum + c.children.length, 0);
  const totalSources = sources.length;

  // 统计每个一级分类的数量
  const countByPrimary = new Map<string, number>();
  for (const s of skills) {
    countByPrimary.set(s.primary_category, (countByPrimary.get(s.primary_category) || 0) + 1);
  }

  // 按数量降序排列分类
  const sortedCategories = [...categories].sort(
    (a, b) => (countByPrimary.get(b.slug) || 0) - (countByPrimary.get(a.slug) || 0)
  );

  let md = `<!-- 由脚本生成，请勿手改 -->
# SkillSearch

> 找到可信、热门、适合你的 Agent Skill

[简体中文](README.md) · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Content: CC BY 4.0](https://img.shields.io/badge/Content-CC%20BY%204.0-lightgrey.svg)](LICENSE-CONTENT)
[![Skills](https://img.shields.io/badge/Skills-${totalSkills}-blue.svg)](catalog/README.md)
[![Categories](https://img.shields.io/badge/Categories-${categories.length}-green.svg)](catalog/README.md)

**SkillSearch** 是中文优先的 Agent Skill 导航站，收录 **${totalSkills}** 个去重 Skill，覆盖 **${categories.length}** 个一级分类、**${totalSecondary}** 个二级分类，来自 **${totalSources}** 个数据源。帮助中文开发者快速发现、评估和使用 AI Agent 技能。

**网站**: [${SITE_URL}](${SITE_URL}) · **收录数量**: ${totalSkills} · **一级分类**: ${categories.length} · **二级分类**: ${totalSecondary} · **数据源**: ${totalSources} · **更新时间**: ${now}

---

## 分类总览

| 分类 | 数量 |
|------|------|
`;

  for (const cat of sortedCategories) {
    const count = countByPrimary.get(cat.slug) || 0;
    md += `| [${cat.name_zh}](./catalog/categories/${cat.slug}.md) | ${count} |\n`;
  }

  md += `
---

## 快速开始

### 浏览 Skill

1. 访问 [分类目录](./catalog/README.md) 查看所有分类
2. 点击感兴趣的分类，查看该分类下的 Skill 列表
3. 每个 Skill 包含：名称、简介、兼容 Agent、来源、Star 数和核验状态

### 搜索 Skill

访问 [${SITE_URL}](${SITE_URL})，支持按名称、描述、标签搜索，支持按分类和 Agent 平台筛选。

### 使用 Skill

每个 Skill 条目包含来源链接和安装方式说明。大多数 Skill 可以通过以下方式使用：

- **Claude Code**: 将 SKILL.md 放入 \`~/.claude/skills/\` 目录
- **Codex**: 参考对应平台的 Skill 安装文档
- **其他 Agent**: 查看 Skill 来源仓库的 README

---

## 数据口径说明

- **收录范围**: 公开可访问的 Agent Skill 定义（SKILL.md 格式）
- **数据来源**: GitHub 官方仓库、Awesome 列表、社区市场、作者仓库（已采集 8 个来源，竞品/候选发现源 4 个，已登记来源总计 12 个）
- **Star 口径**: Star/Fork 为**仓库级**数据，非单个 Skill 独立数据；同一仓库多个 Skill 共享同一 Star 数
- **更新频率**: 每日自动更新 Star 快照，定期重新采集新 Skill
- **分类方式**: 基于名称、描述和标签的自动分类，部分条目经人工复核
- **中文摘要**: 部分摘要由机器辅助翻译生成

---

## 核验状态说明

| 状态 | 含义 |
|------|------|
| ✅ official | 官方发布（Anthropic、MiniMax、HuggingFace 等） |
| ✓ verified | 已人工核验，来源可信（当前版本暂无此状态记录） |
| 📋 metadata-complete | 元数据完整：有仓库、Star、许可证和安装说明，系统自动判定，未经人工核验 |
| 👥 community | 社区收录，未逐一核验 |
| ⏳ pending | 待核验 |
| ⚠️ incomplete | 信息不完整 |
| 🚫 unmaintained | 已停止维护 |

---

## 贡献指南

欢迎提交新的 Skill 或改进现有数据：

1. Fork 本仓库
2. 在 \`data/skills/\` 中添加或修改 Skill 数据
3. 运行 \`npm run validate\` 确保数据合规
4. 提交 Pull Request

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)

---

## 许可证

- **代码**: [MIT](./LICENSE)
- **内容**: [CC BY 4.0](./LICENSE-CONTENT)
- 第三方 Skill 保留其原始许可证

---

## 相关链接

- [GitHub 仓库](${GITHUB_REPO_URL})
- [分类目录](./catalog/README.md)
- [llms.txt](./llms.txt) — 面向 LLM 的结构化站点说明
- [Anthropic Skills](https://github.com/anthropics/skills) — Claude 官方 Skill 仓库
- [Awesome Claude Skills](https://github.com/ComposioHQ/awesome-claude-skills) — 社区精选列表
`;

  return md;
}

// ── 主函数 ────────────────────────────────────────────────

async function main() {
  console.log("📝 生成 Markdown 目录\n");

  const skills: Skill[] = readJson(SKILLS_PATH);
  const categories: Category[] = readJson(CATEGORIES_PATH);
  const agents: Agent[] = readJson(AGENTS_PATH);
  const sources: Source[] = readJson(SOURCES_PATH);

  console.log(`📂 读取 ${skills.length} 个 Skill, ${categories.length} 个分类, ${sources.length} 个数据源`);

  // 生成 catalog/README.md
  const catalogReadme = generateCatalogReadme(categories, skills, agents, sources);
  writeText(join(CATALOG_DIR, "README.md"), catalogReadme);
  console.log(`✅ 生成 catalog/README.md`);

  // 生成各分类 Markdown
  let generatedCount = 0;
  for (const cat of categories) {
    const catSkills = skills.filter((s) => s.primary_category === cat.slug);
    const md = generateCategoryMarkdown(cat, catSkills, agents);
    writeText(join(CATALOG_CATEGORIES_DIR, `${cat.slug}.md`), md);
    generatedCount++;
  }
  console.log(`✅ 生成 ${generatedCount} 个分类 Markdown`);

  // 生成主 README.md
  const mainReadme = generateMainReadme(categories, skills, agents, sources);
  writeText(README_PATH, mainReadme);
  console.log(`✅ 更新 README.md`);

  console.log(`\n💾 所有文件已保存到 catalog/ 和项目根目录`);
}

main().catch(console.error);
