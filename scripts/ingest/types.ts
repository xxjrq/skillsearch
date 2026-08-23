/**
 * 共享类型定义 — 所有采集脚本使用
 */

/** 原始 Skill 记录（从各数据源采集的未标准化数据） */
export interface RawSkill {
  /** 唯一标识：source_id + repo + path */
  id: string;
  /** Skill 名称 */
  name: string;
  /** 描述（原始语言） */
  description: string;
  /** 描述语言 */
  description_lang: "zh" | "en" | "mixed" | "unknown";
  /** 来源数据源 ID */
  source_id: string;
  /** GitHub 仓库 URL */
  repository_url: string;
  /** SKILL.md 在仓库中的路径 */
  skill_path: string;
  /** 仓库 stars */
  repo_stars: number;
  /** 仓库 forks */
  repo_forks: number;
  /** 仓库最后更新时间 */
  repo_updated_at: string;
  /** 仓库 license */
  repo_license: string | null;
  /** SKILL.md frontmatter 原始内容 */
  frontmatter: Record<string, unknown>;
  /** SKILL.md 正文摘要（前 500 字符） */
  body_excerpt: string;
  /** 标签 */
  tags: string[];
  /** 采集时间 */
  collected_at: string;
}

/** 标准化后的 Skill 记录 */
export interface NormalizedSkill extends RawSkill {
  /** 中文摘要 */
  summary_zh: string;
  /** 摘要是否为机器辅助翻译 */
  summary_zh_machine_translated: boolean;
  /** 推断分类 */
  category: string;
  /** 分类置信度 */
  category_confidence: "high" | "medium" | "low";
  /** 是否需要人工复核分类 */
  category_needs_review: boolean;
}

/** 仓库信息 */
export interface RepoInfo {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  license: { spdx_id: string } | null;
  default_branch: string;
}

/** SKILL.md 文件发现结果 */
export interface SkillFile {
  path: string;
  download_url: string;
}

/** 采集进度状态（用于断点续传） */
export interface IngestState {
  source_id: string;
  started_at: string;
  completed_repos: string[];
  pending_repos: string[];
  skills_collected: number;
  errors: Array<{ repo: string; error: string; at: string }>;
  finished_at: string | null;
}
