#!/usr/bin/env npx tsx
/**
 * SkillSearch 数据质量审计脚本
 *
 * 功能：
 * 1. 审计 data/skills/skills.json 的数据质量（只读统计）
 *    - 核验状态分布
 *    - 许可证分布
 *    - 兼容性证据（每个 Agent 平台的 Skill 数量）
 *    - 数据完整性（GitHub 地址 / Star / 安装说明）
 * 2. 可选写回优化结果（--write）：
 *    - 核验状态按规则重新分级（official / metadata-complete / community / pending / unmaintained）
 *    - 许可证清洗为 SPDX 标识符
 *    - 基于本地已采集证据补充 compatible_agents（不联网、不猜测）
 * 3. 生成 data/sources/quality-report.json
 *
 * 用法：
 *   npx tsx scripts/validate/audit-quality.ts           # 只审计 + 生成报告
 *   npx tsx scripts/validate/audit-quality.ts --write   # 审计 + 写回优化后的 skills.json
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const SKILLS_PATH = resolve(ROOT, "data/skills/skills.json");
const REPORT_PATH = resolve(ROOT, "data/sources/quality-report.json");
const RAW_DIR = resolve(ROOT, "data/sources/raw");

const WRITE = process.argv.includes("--write");

// ── 类型 ────────────────────────────────────────────────────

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

interface Issue {
  category: string;
  severity: "error" | "warning" | "info";
  count: number;
  message: string;
  samples: string[];
}

// ── 常量 ────────────────────────────────────────────────────

/** 官方仓库 owner 白名单（与任务规则一致） */
const OFFICIAL_OWNERS = new Set([
  "anthropics",
  "minimax-ai",
  "huggingface",
]);

/** 一年毫秒数，用于 unmaintained 判定 */
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/** 许可证 SPDX 标准化映射（key 为小写） */
const LICENSE_MAP: Record<string, string> = {
  mit: "MIT",
  "mit-0": "MIT-0",
  "apache-2.0": "Apache-2.0",
  "apache-2": "Apache-2.0",
  apache2: "Apache-2.0",
  "gpl-3.0": "GPL-3.0",
  "gpl-3": "GPL-3.0",
  gpl3: "GPL-3.0",
  "gpl-2.0": "GPL-2.0",
  "agpl-3.0": "AGPL-3.0",
  "lgpl-3.0": "LGPL-3.0",
  "bsd-2-clause": "BSD-2-Clause",
  "bsd-3-clause": "BSD-3-Clause",
  "mpl-2.0": "MPL-2.0",
  "cc0-1.0": "CC0-1.0",
  "cc-by-4.0": "CC-BY-4.0",
  "cc-by-sa-4.0": "CC-BY-SA-4.0",
  unlicense: "Unlicense",
  isc: "ISC",
  // GitHub API 对未知许可证返回 NOASSERTION，统一为 Unknown
  noassertion: "Unknown",
  unknown: "Unknown",
  "": "Unknown",
};

/** Agent 平台证据规则：topic 精确匹配（最强证据） */
const AGENT_TOPIC_EVIDENCE: Record<string, Set<string>> = {
  "claude-code": new Set([
    "claude-code",
    "claude-code-skill",
    "claude-code-skills",
    "claude-skill",
    "claude-skills",
    "claude-code-plugin",
    "claude-code-plugins",
    "claude-plugin",
    "claude-subagents",
  ]),
  codex: new Set([
    "codex",
    "codex-skill",
    "codex-skills",
    "codex-cli",
    "openai-codex",
    "codex-plugin",
  ]),
  cursor: new Set([
    "cursor",
    "cursor-skill",
    "cursor-skills",
    "cursor-rules",
    "cursor-plugin",
  ]),
  "gemini-cli": new Set([
    "gemini-cli",
    "gemini-cli-extension",
    "gemini-cli-skills",
    "gemini-skills",
  ]),
  opencode: new Set(["opencode", "opencode-plugin", "opencode-skills"]),
  openclaw: new Set(["openclaw", "openclaw-skill", "openclaw-skills"]),
  workbuddy: new Set(["workbuddy"]),
};

/**
 * Agent 平台文本证据（保守）：只接受明确的平台标识，
 * 不匹配裸 "claude" / "gemini" / "cursor"（歧义大，可能指模型或编辑器本身）。
 *
 * 注意：description / body_excerpt 中的平台名多为安装路径或描述性文字
 * （如 `~/.claude/skills/`），不能作为"兼容某 Agent"的语义证据。
 * 因此文本证据默认不启用，仅以 GitHub topics（作者主动标注）为准。
 */
const AGENT_TEXT_EVIDENCE: Record<string, RegExp> = {};

// ── 工具函数 ────────────────────────────────────────────────

function normRepoUrl(url: string | null): string | null {
  if (!url) return null;
  return url
    .replace(/^https?:\/\/github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

function repoOwner(url: string | null): string | null {
  const norm = normRepoUrl(url);
  if (!norm) return null;
  return norm.split("/")[0] ?? null;
}

function normalizeLicense(raw: string | null | undefined): string {
  if (!raw) return "Unknown";
  const trimmed = String(raw).trim();
  const mapped = LICENSE_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  // 已是大写 SPDX 形式（如 MIT、Apache-2.0）且不在映射表，保持原样
  return trimmed;
}

function isKnownLicense(license: string): boolean {
  return license !== "Unknown" && license !== "NOASSERTION" && license !== "";
}

// ── 本地证据加载 ────────────────────────────────────────────

interface RepoEvidence {
  topics: string[];
  text: string;
}

async function loadLocalEvidence(): Promise<Map<string, RepoEvidence>> {
  const byRepo = new Map<string, RepoEvidence>();
  const add = (repoUrl: string | null, ev: Partial<RepoEvidence>) => {
    const key = normRepoUrl(repoUrl ?? null);
    if (!key) return;
    const cur = byRepo.get(key) ?? { topics: [], text: "" };
    if (ev.topics) cur.topics.push(...ev.topics);
    if (ev.text) cur.text += " " + ev.text;
    byRepo.set(key, cur);
  };

  const files: Array<{ name: string; kind: string }> = [
    { name: "github-search-discovery.json", kind: "discovery" },
    { name: "batch-collection.json", kind: "batch" },
    { name: "anthropics-skills.json", kind: "official" },
    { name: "huggingface-skills.json", kind: "official" },
    { name: "minimax-ai-skills.json", kind: "official" },
    { name: "agent-skills-context-engineering.json", kind: "batch" },
    { name: "anbeime-skill.json", kind: "batch" },
    { name: "composio-awesome-claude-skills.json", kind: "batch" },
    { name: "xiaolai-antigravity-awesome-skills.json", kind: "batch" },
  ];

  for (const f of files) {
    let data: unknown;
    try {
      data = JSON.parse(await readFile(resolve(RAW_DIR, f.name), "utf-8"));
    } catch {
      continue; // 文件不存在则跳过
    }
    if (!Array.isArray(data)) continue;
    for (const rec of data as Array<Record<string, unknown>>) {
      const repoUrl =
        (rec.html_url as string) ??
        (rec.repository_url as string) ??
        (rec.source_url as string) ??
        null;
      const topics = Array.isArray(rec.topics) ? (rec.topics as string[]) : [];
      const textParts = [
        rec.description,
        rec.body_excerpt,
        rec.summary_en,
        rec.summary,
        rec.frontmatter ? JSON.stringify(rec.frontmatter) : "",
      ]
        .filter(Boolean)
        .join(" ");
      if (f.kind === "discovery") {
        add(repoUrl, { topics, text: (rec.description as string) ?? "" });
      } else {
        add(repoUrl, { topics, text: textParts });
      }
    }
  }
  return byRepo;
}

/** 根据本地证据推断 Skill 兼容的 Agent 平台（只返回有证据的） */
function inferAgentsFromEvidence(ev: RepoEvidence | undefined): string[] {
  if (!ev) return [];
  const found = new Set<string>();
  const topicSet = new Set(ev.topics.map((t) => t.toLowerCase()));
  for (const [agent, topics] of Object.entries(AGENT_TOPIC_EVIDENCE)) {
    for (const t of topics) {
      if (topicSet.has(t)) {
        found.add(agent);
        break;
      }
    }
  }
  const text = ev.text;
  for (const [agent, re] of Object.entries(AGENT_TEXT_EVIDENCE)) {
    if (re.test(text)) found.add(agent);
  }
  return [...found];
}

// ── 核验状态规则 ────────────────────────────────────────────

function computeVerificationStatus(skill: Skill, now: Date): string {
  const owner = repoOwner(skill.repository_url);
  const hasRepo = !!skill.repository_url;
  const hasStars = skill.github_stars != null;
  const hasLicense = isKnownLicense(skill.license);
  const hasInstall = Array.isArray(skill.install_methods) && skill.install_methods.length > 0;

  // unmaintained: GitHub 仓库超过 1 年未更新（优先于其他非 official 状态）
  if (hasRepo && skill.github_updated_at) {
    const updated = new Date(skill.github_updated_at);
    if (!Number.isNaN(updated.getTime()) && now.getTime() - updated.getTime() > ONE_YEAR_MS) {
      return "unmaintained";
    }
  }

  // official: 官方仓库白名单 或 已标记 official
  if (skill.official || (owner && OFFICIAL_OWNERS.has(owner))) {
    return "official";
  }

  // metadata-complete: 有仓库 + Star + 许可证 + 安装说明（自动判定，非人工核验）
  if (hasRepo && hasStars && hasLicense && hasInstall) {
    return "metadata-complete";
  }

  // community: 有仓库但缺部分信息
  if (hasRepo) {
    return "community";
  }

  // pending: 信息不完整
  return "pending";
}

// ── 主流程 ──────────────────────────────────────────────────

async function main() {
  console.log(`📂 读取 ${SKILLS_PATH}`);
  const skills = JSON.parse(await readFile(SKILLS_PATH, "utf-8")) as Skill[];
  console.log(`   共 ${skills.length} 条记录\n`);

  const now = new Date();
  const evidence = await loadLocalEvidence();
  console.log(`🔍 加载本地证据仓库 ${evidence.size} 个\n`);

  // ── 写回前的原始分布（用于对比） ──
  const beforeStatus = countBy(skills, (s) => s.verification_status);
  const beforeLicense = countBy(skills, (s) => s.license);

  // ── 转换（内存中先算，--write 才落盘） ──
  const issues: Issue[] = [];
  const addIssue = (category: string, severity: Issue["severity"], message: string, id: string) => {
    let it = issues.find((i) => i.category === category && i.message === message);
    if (!it) {
      it = { category, severity, count: 0, message, samples: [] };
      issues.push(it);
    }
    it.count++;
    if (it.samples.length < 5) it.samples.push(id);
  };

  let statusChanged = 0;
  let licenseChanged = 0;
  let agentsChanged = 0;
  const agentChangeSamples: string[] = [];

  const updated: Skill[] = skills.map((s) => {
    const next: Skill = { ...s };

    // 1. 许可证清洗
    const newLicense = normalizeLicense(s.license);
    if (newLicense !== s.license) {
      licenseChanged++;
      next.license = newLicense;
    }

    // 2. 核验状态
    const newStatus = computeVerificationStatus(next, now);
    if (newStatus !== s.verification_status) {
      statusChanged++;
      next.verification_status = newStatus;
    }

    // 3. 兼容性证据补充（只根据本地证据，不猜测）
    const repoKey = normRepoUrl(s.repository_url);
    const ev = repoKey ? evidence.get(repoKey) : undefined;
    const inferred = inferAgentsFromEvidence(ev);
    const current = new Set(s.compatible_agents ?? []);

    if (inferred.length > 0) {
      // 有明确 topic 证据：追加证据中的平台（保留 universal，因为它是"通用"语义，
      // 与"同时被某平台明确支持"不冲突；不删除已有值，不猜测）
      const merged = new Set([...current]);
      for (const a of inferred) merged.add(a);
      const nextAgents = [...merged].sort();
      if (JSON.stringify(nextAgents) !== JSON.stringify([...s.compatible_agents].sort())) {
        agentsChanged++;
        if (agentChangeSamples.length < 10) {
          agentChangeSamples.push(
            `${s.id}: [${s.compatible_agents}] → [${nextAgents}]`
          );
        }
        next.compatible_agents = nextAgents;
      }
    } else if (current.size === 0) {
      // 无任何兼容信息且无证据 → 标记 universal（通用 Skill）
      next.compatible_agents = ["universal"];
      agentsChanged++;
    }
    // 无证据且已有值：保持不变，不猜测

    // ── 问题收集 ──
    if (!s.repository_url) addIssue("integrity", "warning", "缺少 GitHub 仓库地址", s.id);
    if (s.github_stars == null) addIssue("integrity", "info", "缺少 Star 数据", s.id);
    if (!s.install_methods || s.install_methods.length === 0)
      addIssue("integrity", "warning", "缺少安装说明", s.id);
    if (!isKnownLicense(next.license))
      addIssue("license", "warning", "许可证未知 (Unknown)", s.id);
    if (next.verification_status === "pending")
      addIssue("verification", "warning", "信息不完整，需人工核验", s.id);
    if (next.verification_status === "unmaintained")
      addIssue("verification", "info", "仓库超过 1 年未更新", s.id);
    if (s.summary_zh?.startsWith("[译]"))
      addIssue("i18n", "info", "中文摘要为机器辅助翻译", s.id);

    return next;
  });

  // ── 统计（基于更新后数据） ──
  const afterStatus = countBy(updated, (s) => s.verification_status);
  const afterLicense = countBy(updated, (s) => s.license);

  // 兼容性统计
  const agentCounts: Record<string, number> = {};
  let noAgentInfo = 0;
  for (const s of updated) {
    if (!s.compatible_agents || s.compatible_agents.length === 0) {
      noAgentInfo++;
      continue;
    }
    for (const a of s.compatible_agents) {
      agentCounts[a] = (agentCounts[a] ?? 0) + 1;
    }
  }

  // 完整性统计
  const withRepo = updated.filter((s) => !!s.repository_url).length;
  const withStars = updated.filter((s) => s.github_stars != null).length;
  const withInstall = updated.filter((s) => s.install_methods?.length > 0).length;
  const unknownLicense = updated.filter((s) => !isKnownLicense(s.license)).length;

  const officialCount = afterStatus["official"] ?? 0;
  const verifiedCount = afterStatus["verified"] ?? 0;
  const officialPlusVerified = officialCount + verifiedCount;
  const TARGET = 300;

  // ── 控制台输出 ──
  console.log("═══ 核验状态分布 ═══");
  const STATUS_LABELS: Record<string, string> = {
    official: "官方",
    verified: "已人工核验",
    "metadata-complete": "元数据完整",
    community: "社区收录",
    pending: "待核验",
    incomplete: "来源不完整",
    unmaintained: "长期未维护",
  };
  for (const key of ["official", "verified", "metadata-complete", "community", "pending", "incomplete", "unmaintained"]) {
    const before = beforeStatus[key] ?? 0;
    const after = afterStatus[key] ?? 0;
    const delta = after !== before ? ` (原 ${before})` : "";
    console.log(`  ${STATUS_LABELS[key]} (${key}): ${after}${delta}`);
  }
  console.log(
    `\n🎯 official + verified = ${officialPlusVerified} / 目标 ${TARGET} → ` +
      (officialPlusVerified >= TARGET ? "✅ 达标" : "❌ 未达标")
  );

  console.log("\n═══ 许可证分布 ═══");
  for (const [lic, count] of Object.entries(afterLicense).sort((a, b) => b[1] - a[1])) {
    const before = beforeLicense[lic] ?? 0;
    const delta = before !== count ? ` (原 ${before})` : "";
    console.log(`  ${lic}: ${count}${delta}`);
  }
  console.log(`  Unknown 许可证: ${unknownLicense}`);

  console.log("\n═══ 兼容性证据 ═══");
  for (const [agent, count] of Object.entries(agentCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${agent}: ${count}`);
  }
  console.log(`  无兼容 Agent 信息: ${noAgentInfo}`);

  console.log("\n═══ 数据完整性 ═══");
  console.log(`  有 GitHub 地址: ${withRepo} / ${updated.length}`);
  console.log(`  无 GitHub 地址: ${updated.length - withRepo}`);
  console.log(`  有 Star 数据:   ${withStars} / ${updated.length}`);
  console.log(`  无 Star 数据:   ${updated.length - withStars}`);
  console.log(`  有安装说明:     ${withInstall} / ${updated.length}`);
  console.log(`  无安装说明:     ${updated.length - withInstall}`);

  console.log("\n═══ 变更摘要 ═══");
  console.log(`  核验状态变更: ${statusChanged} 条`);
  console.log(`  许可证清洗:   ${licenseChanged} 条`);
  console.log(`  兼容性更新:   ${agentsChanged} 条`);
  if (agentChangeSamples.length > 0) {
    console.log("  兼容性变更示例:");
    for (const s of agentChangeSamples) console.log(`    ${s}`);
  }

  // ── 写回 ──
  if (WRITE) {
    await writeFile(SKILLS_PATH, JSON.stringify(updated, null, 2) + "\n", "utf-8");
    console.log(`\n💾 已写回 ${SKILLS_PATH}`);
  } else {
    console.log(`\nℹ️  未加 --write，skills.json 未修改（以上为预览）`);
  }

  // ── 质量报告 ──
  const report = {
    generated_at: now.toISOString(),
    total_skills: updated.length,
    write_applied: WRITE,
    targets: {
      official_plus_verified_goal: TARGET,
      official_plus_verified_actual: officialPlusVerified,
      goal_met: officialPlusVerified >= TARGET,
    },
    verification_status: {
      distribution: afterStatus,
      labels: STATUS_LABELS,
      changed_count: statusChanged,
    },
    license: {
      distribution: afterLicense,
      unknown_count: unknownLicense,
      normalized_count: licenseChanged,
    },
    compatibility: {
      agent_counts: agentCounts,
      no_agent_info: noAgentInfo,
      updated_count: agentsChanged,
      evidence_source: "local-raw-only",
    },
    integrity: {
      with_repository: withRepo,
      without_repository: updated.length - withRepo,
      with_stars: withStars,
      without_stars: updated.length - withStars,
      with_install_methods: withInstall,
      without_install_methods: updated.length - withInstall,
    },
    issues: issues.sort((a, b) => b.count - a.count),
  };

  await mkdir(resolve(REPORT_PATH, ".."), { recursive: true });
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2) + "\n", "utf-8");
  console.log(`📄 质量报告已保存: ${REPORT_PATH}`);

  // 问题摘要
  const errIssues = issues.filter((i) => i.severity === "error");
  const warnIssues = issues.filter((i) => i.severity === "warning");
  console.log(`\n═══ 问题列表 ═══`);
  console.log(`  错误: ${errIssues.length} 类 / 警告: ${warnIssues.length} 类 / 信息: ${issues.length - errIssues.length - warnIssues.length} 类`);
  for (const it of issues.slice(0, 15)) {
    console.log(`  [${it.severity}] ${it.category}: ${it.message} × ${it.count}`);
  }
}

function countBy<T>(arr: T[], fn: (x: T) => string): Record<string, number> {
  const m: Record<string, number> = {};
  for (const x of arr) {
    const k = fn(x);
    m[k] = (m[k] ?? 0) + 1;
  }
  return m;
}

main().catch((e) => {
  console.error("审计脚本执行失败:", e);
  process.exit(1);
});
