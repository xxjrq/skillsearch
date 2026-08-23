# 贡献指南

感谢你对 SkillSearch 的关注！本项目是一个中文优先的 Agent Skill 导航站。

## 基本原则

- **不复制第三方内容**：不要从其他仓库复制完整的 Skill 代码或文档
- **事实可验证**：收录的每个 Skill 必须有可验证的来源地址
- **不提交凭证**：永远不要提交 API Key、Token、Cookie 或任何凭证
- **数据真实**：不使用假数据填充目录

## 提交新 Skill

1. 使用 GitHub Issue 模板提交
2. 提供 Skill 名称、来源地址、一句话说明
3. 说明兼容的 Agent 平台
4. 如果是你自己的 Skill，欢迎自荐

## 纠错

如果你发现任何信息错误（Star 数、许可证、兼容性等），请：

1. 打开 GitHub Issue
2. 使用"纠错"模板
3. 提供正确的信息和来源

## 数据源申请

如果你知道一个未被收录的 Skill 来源：

1. 打开 GitHub Issue
2. 使用"数据源申请"模板
3. 说明来源地址和覆盖范围

## 数据格式说明

每条 Skill 数据存储在 `data/skills/skills.json` 中，遵循 [`schemas/skill.schema.json`](schemas/skill.schema.json)。

### 必填字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 唯一标识，格式 `github:owner/repo/path` 或 `marketplace:platform/owner/slug` |
| `slug` | string | URL 友好标识，小写字母+连字符 |
| `name` | string | Skill 名称 |
| `summary_zh` | string | 中文一句话说明（必填） |
| `summary_en` | string\|null | 英文一句话说明（可选） |
| `primary_category` | string | 一级分类 slug，见下方分类表 |
| `secondary_categories` | string[] | 二级分类 slug 列表，至少 1 个 |
| `tags` | string[] | 任务标签，至少 2 个 |
| `languages` | string[] | 内容语言：`zh`、`en` |
| `compatible_agents` | string[] | 兼容的 Agent 平台 |
| `source_kind` | string | 来源类型 |
| `source_url` | string | 来源地址（可验证） |
| `publisher` | string | 发布者/作者 |
| `official` | boolean | 是否官方发布 |
| `license` | string | SPDX 许可证标识或 `Unknown` |
| `collected_at` | string | 数据采集时间（ISO 日期） |
| `verification_status` | string | 核验状态 |
| `install_methods` | string[] | 安装方式 |

### 可选字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `repository_url` | string\|null | GitHub 仓库地址 |
| `skill_path` | string\|null | 仓库内路径 |
| `github_stars` | number\|null | Star 数，未知用 `null` 不用 `0` |
| `github_forks` | number\|null | Fork 数，未知用 `null` 不用 `0` |
| `github_updated_at` | string\|null | 仓库最近更新时间 |
| `risk_notes` | string\|null | 风险提示 |

## 分类体系

SkillSearch 使用 20 个一级分类，每个一级分类下有若干二级分类。

| 一级分类 | slug |
|----------|------|
| 编程开发 | `programming` |
| 编程语言与框架 | `languages-frameworks` |
| 测试与质量 | `testing-quality` |
| DevOps、云与运维 | `devops-cloud` |
| AI、模型与 Agent | `ai-models-agents` |
| 数据工程与分析 | `data-engineering` |
| 安全与隐私 | `security-privacy` |
| 调研与知识管理 | `research-knowledge` |
| 文档与办公 | `documents-office` |
| 产品与项目管理 | `product-project` |
| 设计与用户体验 | `design-ux` |
| 图片、视频与音频 | `media-av` |
| 写作与内容创作 | `writing-content` |
| 营销、增长与运营 | `marketing-growth` |
| 商业、销售与客户服务 | `business-sales` |
| 财务、法律与合规 | `finance-legal` |
| 自动化与连接器 | `automation-connectors` |
| 教育与学习 | `education-learning` |
| 个人效率与职业发展 | `personal-productivity` |
| 行业与专业场景 | `industry-professional` |

完整分类定义见 [`data/taxonomy/categories.json`](data/taxonomy/categories.json)。

## 核验状态定义

| 状态 | 含义 | 使用场景 |
|------|------|----------|
| `official` | 官方发布 | Anthropic、MiniMax、HuggingFace 等平台官方仓库 |
| `verified` | 已人工核验 | 人工确认来源可信、信息准确（当前版本暂无此状态记录） |
| `metadata-complete` | 元数据完整 | 有仓库、Star、许可证和安装说明，系统自动判定，未经人工核验 |
| `community` | 社区收录 | 从 Awesome 列表、社区市场批量收录，未逐一核验 |
| `pending` | 待核验 | 新提交，等待审核 |
| `incomplete` | 不完整 | 缺少关键信息（如来源地址、许可证） |
| `unmaintained` | 停更 | 仓库已归档或超过 1 年无更新 |

## 数据源类型

| 类型 | 说明 |
|------|------|
| `official-repo` | 平台官方 Skill 仓库 |
| `author-repo` | 作者个人仓库 |
| `awesome-index` | Awesome 列表/索引 |
| `marketplace` | 社区 Skill 市场 |
| `manual-submission` | 人工提交 |

## 开发

```bash
npm install
npm run dev
```

## 测试

```bash
npm run test        # 单元测试
npm run test:e2e    # 端到端测试
npm run validate    # 数据校验
```

## PR 检查清单

提交 PR 前请确认：

- [ ] `npm run validate` 数据校验通过
- [ ] `npm run test` 测试通过
- [ ] `npm run lint` 无 lint 错误
- [ ] 无凭证泄露（API Key、Token、Cookie）
- [ ] 新 Skill 有来源地址和核验状态
- [ ] 新 Skill 的 `primary_category` 属于 20 个一级分类之一
- [ ] 新 Skill 的 `secondary_categories` 至少包含 1 个有效 slug
- [ ] 新 Skill 的 `tags` 至少包含 2 个标签
- [ ] 新 Skill 的 `compatible_agents` 至少包含 1 个平台
- [ ] 新 Skill 的 `source_url` 可以正常访问
- [ ] 如果修改了分类体系，同步更新了 `data/taxonomy/categories.json`
- [ ] 如果修改了 Skill 数据，运行了 `npm run generate:catalog` 重新生成目录
