<!-- 由脚本生成，请勿手改 -->
# SkillSearch

> 找到可信、热门、适合你的 Agent Skill

[简体中文](README.md) · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Content: CC BY 4.0](https://img.shields.io/badge/Content-CC%20BY%204.0-lightgrey.svg)](LICENSE-CONTENT)
[![Skills](https://img.shields.io/badge/Skills-1676-blue.svg)](catalog/README.md)
[![Categories](https://img.shields.io/badge/Categories-20-green.svg)](catalog/README.md)

**SkillSearch** 是中文优先的 Agent Skill 导航站，收录 **1676** 个去重 Skill，覆盖 **20** 个一级分类、**232** 个二级分类，来自 **12** 个数据源。帮助中文开发者快速发现、评估和使用 AI Agent 技能。

**网站**: [https://xxjrq.github.io/skillsearch](https://xxjrq.github.io/skillsearch) · **收录数量**: 1676 · **一级分类**: 20 · **二级分类**: 232 · **数据源**: 12 · **更新时间**: 2026-08-23

---

## 分类总览

| 分类 | 数量 |
|------|------|
| [编程语言与框架](./catalog/categories/languages-frameworks.md) | 438 |
| [编程开发](./catalog/categories/programming.md) | 353 |
| [AI、模型与 Agent](./catalog/categories/ai-models-agents.md) | 209 |
| [DevOps、云与运维](./catalog/categories/devops-cloud.md) | 141 |
| [文档与办公](./catalog/categories/documents-office.md) | 82 |
| [测试与质量](./catalog/categories/testing-quality.md) | 71 |
| [写作与内容创作](./catalog/categories/writing-content.md) | 57 |
| [调研与知识管理](./catalog/categories/research-knowledge.md) | 56 |
| [自动化与连接器](./catalog/categories/automation-connectors.md) | 51 |
| [设计与用户体验](./catalog/categories/design-ux.md) | 37 |
| [数据工程与分析](./catalog/categories/data-engineering.md) | 33 |
| [安全与隐私](./catalog/categories/security-privacy.md) | 25 |
| [产品与项目管理](./catalog/categories/product-project.md) | 18 |
| [图片、视频与音频](./catalog/categories/media-av.md) | 15 |
| [营销、增长与运营](./catalog/categories/marketing-growth.md) | 15 |
| [商业、销售与客户服务](./catalog/categories/business-sales.md) | 15 |
| [财务、法律与合规](./catalog/categories/finance-legal.md) | 15 |
| [教育与学习](./catalog/categories/education-learning.md) | 15 |
| [个人效率与职业发展](./catalog/categories/personal-productivity.md) | 15 |
| [行业与专业场景](./catalog/categories/industry-professional.md) | 15 |

---

## 快速开始

### 浏览 Skill

1. 访问 [分类目录](./catalog/README.md) 查看所有分类
2. 点击感兴趣的分类，查看该分类下的 Skill 列表
3. 每个 Skill 包含：名称、简介、兼容 Agent、来源、Star 数和核验状态

### 搜索 Skill

访问 [https://xxjrq.github.io/skillsearch](https://xxjrq.github.io/skillsearch)，支持按名称、描述、标签搜索，支持按分类和 Agent 平台筛选。

### 使用 Skill

每个 Skill 条目包含来源链接和安装方式说明。大多数 Skill 可以通过以下方式使用：

- **Claude Code**: 将 SKILL.md 放入 `~/.claude/skills/` 目录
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
2. 在 `data/skills/` 中添加或修改 Skill 数据
3. 运行 `npm run validate` 确保数据合规
4. 提交 Pull Request

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)

---

## 许可证

- **代码**: [MIT](./LICENSE)
- **内容**: [CC BY 4.0](./LICENSE-CONTENT)
- 第三方 Skill 保留其原始许可证

---

## 相关链接

- [GitHub 仓库](https://github.com/xxjrq/skillsearch)
- [分类目录](./catalog/README.md)
- [llms.txt](./llms.txt) — 面向 LLM 的结构化站点说明
- [Anthropic Skills](https://github.com/anthropics/skills) — Claude 官方 Skill 仓库
- [Awesome Claude Skills](https://github.com/ComposioHQ/awesome-claude-skills) — 社区精选列表
