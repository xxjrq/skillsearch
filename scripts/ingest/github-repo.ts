/**
 * 从 GitHub 仓库采集 Skill
 *
 * 用法: npx tsx scripts/ingest/github-repo.ts <owner/repo> [--source-id <id>]
 *
 * 功能:
 * - 获取仓库信息（stars, forks, updated_at, license）
 * - 扫描仓库中的 SKILL.md 文件
 * - 解析 SKILL.md 的 frontmatter
 * - 支持断点续传（已采集的跳过）
 * - 限速：每次请求间隔 1 秒
 */
import { join } from "node:path";
import { existsSync } from "node:fs";
import {
  ghApi,
  ensureDir,
  readJson,
  writeJson,
  makeSkillId,
  detectLang,
  parseFrontmatter,
} from "./utils.js";
import type { RawSkill, RepoInfo, SkillFile, IngestState } from "./types.js";

const PROJECT_ROOT = join(__dirname, "../..");
const RAW_DIR = join(PROJECT_ROOT, "data/sources/raw");
const STATE_DIR = join(PROJECT_ROOT, "data/sources/.state");

interface GhRepoResponse {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  license: { spdx_id: string } | null;
  default_branch: string;
}

interface GhTreeItem {
  path: string;
  type: string;
  url: string;
}

interface GhTreeResponse {
  tree: GhTreeItem[];
  truncated: boolean;
}

interface GhContentResponse {
  content: string;
  encoding: string;
}

/** 获取仓库信息 */
async function fetchRepoInfo(repo: string): Promise<RepoInfo> {
  const data = (await ghApi(`repos/${repo}`)) as GhRepoResponse;
  return {
    full_name: data.full_name,
    html_url: data.html_url,
    description: data.description,
    stargazers_count: data.stargazers_count,
    forks_count: data.forks_count,
    updated_at: data.updated_at,
    license: data.license,
    default_branch: data.default_branch,
  };
}

/** 扫描仓库中的 SKILL.md 文件 */
async function findSkillFiles(repo: string, branch: string): Promise<SkillFile[]> {
  const data = (await ghApi(
    `repos/${repo}/git/trees/${branch}?recursive=1`
  )) as GhTreeResponse;

  if (data.truncated) {
    console.warn(`  ⚠️  ${repo} 目录树被截断，可能有遗漏`);
  }

  return data.tree
    .filter(
      (item) =>
        item.type === "blob" &&
        (item.path.endsWith("SKILL.md") || item.path.endsWith("skill.md"))
    )
    .map((item) => ({
      path: item.path,
      download_url: `https://raw.githubusercontent.com/${repo}/${branch}/${item.path}`,
    }));
}

/** 获取文件内容 */
async function fetchFileContent(repo: string, path: string): Promise<string> {
  const data = (await ghApi(
    `repos/${repo}/contents/${path}?ref=HEAD`
  )) as GhContentResponse;

  if (data.encoding === "base64") {
    return Buffer.from(data.content, "base64").toString("utf-8");
  }
  return data.content;
}

/** 从 SKILL.md 内容提取 Skill 信息 */
function extractSkillInfo(
  content: string,
  repo: string,
  repoInfo: RepoInfo,
  skillPath: string,
  sourceId: string
): RawSkill {
  const { frontmatter, body } = parseFrontmatter(content);

  const name =
    (frontmatter.name as string) ||
    (frontmatter.title as string) ||
    skillPath.replace(/\/SKILL\.md$/i, "").split("/").pop() ||
    "unknown";

  const description =
    (frontmatter.description as string) ||
    body.substring(0, 500).replace(/\n/g, " ").trim();

  const tags: string[] = [];
  if (Array.isArray(frontmatter.tags)) {
    tags.push(...(frontmatter.tags as string[]));
  }
  if (Array.isArray(frontmatter.keywords)) {
    tags.push(...(frontmatter.keywords as string[]));
  }

  return {
    id: makeSkillId(sourceId, repo, skillPath),
    name,
    description,
    description_lang: detectLang(description),
    source_id: sourceId,
    repository_url: repoInfo.html_url,
    skill_path: skillPath,
    repo_stars: repoInfo.stargazers_count,
    repo_forks: repoInfo.forks_count,
    repo_updated_at: repoInfo.updated_at,
    repo_license: repoInfo.license?.spdx_id || null,
    frontmatter,
    body_excerpt: body.substring(0, 500),
    tags,
    collected_at: new Date().toISOString(),
  };
}

/** 加载采集状态 */
function loadState(sourceId: string): IngestState {
  const stateFile = join(STATE_DIR, `${sourceId}.json`);
  if (existsSync(stateFile)) {
    return readJson<IngestState>(stateFile);
  }
  return {
    source_id: sourceId,
    started_at: new Date().toISOString(),
    completed_repos: [],
    pending_repos: [],
    skills_collected: 0,
    errors: [],
    finished_at: null,
  };
}

/** 保存采集状态 */
function saveState(state: IngestState): void {
  ensureDir(STATE_DIR);
  writeJson(join(STATE_DIR, `${state.source_id}.json`), state);
}

/** 主函数：采集单个仓库 */
export async function ingestRepo(
  repo: string,
  sourceId: string
): Promise<RawSkill[]> {
  const state = loadState(sourceId);

  // 断点续传：已完成的跳过
  if (state.completed_repos.includes(repo)) {
    console.log(`  ⏭️  ${repo} 已采集，跳过`);
    return [];
  }

  console.log(`  📦 采集 ${repo}...`);

  try {
    // 1. 获取仓库信息
    const repoInfo = await fetchRepoInfo(repo);
    console.log(
      `     ⭐ ${repoInfo.stargazers_count} | 🍴 ${repoInfo.forks_count} | 📅 ${repoInfo.updated_at}`
    );

    // 2. 扫描 SKILL.md 文件
    const skillFiles = await findSkillFiles(repo, repoInfo.default_branch);
    console.log(`     📄 发现 ${skillFiles.length} 个 SKILL.md 文件`);

    if (skillFiles.length === 0) {
      state.completed_repos.push(repo);
      saveState(state);
      return [];
    }

    // 3. 逐个获取并解析 SKILL.md
    const skills: RawSkill[] = [];
    for (const file of skillFiles) {
      try {
        const content = await fetchFileContent(repo, file.path);
        const skill = extractSkillInfo(content, repo, repoInfo, file.path, sourceId);
        skills.push(skill);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`     ⚠️  解析 ${file.path} 失败: ${msg}`);
        state.errors.push({
          repo: `${repo}/${file.path}`,
          error: msg,
          at: new Date().toISOString(),
        });
      }
    }

    // 4. 保存原始数据
    ensureDir(RAW_DIR);
    const outputFile = join(RAW_DIR, `${sourceId}.json`);
    let existing: RawSkill[] = [];
    if (existsSync(outputFile)) {
      existing = readJson<RawSkill[]>(outputFile);
    }

    // 合并：移除同仓库旧数据，添加新数据
    const filtered = existing.filter((s) => s.repository_url !== repoInfo.html_url);
    const merged = [...filtered, ...skills];
    writeJson(outputFile, merged);

    // 5. 更新状态
    state.completed_repos.push(repo);
    state.skills_collected += skills.length;
    saveState(state);

    console.log(`     ✅ 采集到 ${skills.length} 个 Skill`);
    return skills;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  ❌ ${repo} 采集失败: ${msg}`);
    state.errors.push({ repo, error: msg, at: new Date().toISOString() });
    saveState(state);
    return [];
  }
}

/** CLI 入口 */
async function main() {
  const args = process.argv.slice(2);
  const repo = args[0];
  const sourceIdIdx = args.indexOf("--source-id");
  const sourceId =
    sourceIdIdx !== -1 ? args[sourceIdIdx + 1] : repo.replace(/\//g, "-");

  if (!repo) {
    console.error("用法: npx tsx scripts/ingest/github-repo.ts <owner/repo> [--source-id <id>]");
    process.exit(1);
  }

  console.log(`🚀 开始采集 ${repo} (source: ${sourceId})`);
  const skills = await ingestRepo(repo, sourceId);
  console.log(`✨ 完成，共 ${skills.length} 个 Skill`);
}

// 仅在直接运行时执行
if (process.argv[1]?.includes("github-repo")) {
  main().catch(console.error);
}
