/**
 * 共享工具函数 — GitHub API 调用、限速、缓存
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const RATE_LIMIT_MS = 1000; // 每次请求间隔 1 秒
let lastRequestTime = 0;

/** 限速等待 */
export async function rateLimit(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < RATE_LIMIT_MS) {
    await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - elapsed));
  }
  lastRequestTime = Date.now();
}

/** 通过 gh CLI 调用 GitHub API（认证用户 5000 次/小时） */
export async function ghApi(endpoint: string): Promise<unknown> {
  await rateLimit();
  try {
    const result = execSync(`gh api "${endpoint}" --jq '.'`, {
      encoding: "utf-8",
      timeout: 30_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    return JSON.parse(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`gh api ${endpoint} failed: ${msg}`);
  }
}

/** 通过 gh CLI 调用 GitHub API，带 ETag 缓存 */
export async function ghApiWithCache(
  endpoint: string,
  cacheDir: string
): Promise<{ data: unknown; fromCache: boolean }> {
  const cacheKey = endpoint.replace(/[^a-zA-Z0-9]/g, "_");
  const cacheFile = join(cacheDir, `${cacheKey}.json`);
  const etagFile = join(cacheDir, `${cacheKey}.etag`);

  let etag: string | null = null;
  if (existsSync(etagFile)) {
    etag = readFileSync(etagFile, "utf-8").trim();
  }

  await rateLimit();

  try {
    // 使用 gh api 的 --include 获取响应头
    const headerFlag = etag ? `-H "If-None-Match: ${etag}"` : "";
    const cmd = `gh api "${endpoint}" --include ${headerFlag} 2>&1`;
    const result = execSync(cmd, {
      encoding: "utf-8",
      timeout: 30_000,
      maxBuffer: 10 * 1024 * 1024,
    });

    // 解析响应头和 body
    const headerEnd = result.indexOf("\r\n\r\n");
    if (headerEnd === -1) {
      // 没有响应头，直接解析 JSON
      return { data: JSON.parse(result), fromCache: false };
    }

    const headers = result.substring(0, headerEnd);
    const body = result.substring(headerEnd + 4);

    // 检查 304 Not Modified
    if (headers.includes("304")) {
      if (existsSync(cacheFile)) {
        const cached = JSON.parse(readFileSync(cacheFile, "utf-8"));
        return { data: cached, fromCache: true };
      }
    }

    // 保存 ETag
    const etagMatch = headers.match(/ETag:\s*"([^"]+)"/i);
    if (etagMatch) {
      mkdirSync(dirname(etagFile), { recursive: true });
      writeFileSync(etagFile, etagMatch[1]);
    }

    const data = JSON.parse(body);
    mkdirSync(dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(data, null, 2));
    return { data, fromCache: false };
  } catch (err) {
    // 如果请求失败但有缓存，返回缓存
    if (existsSync(cacheFile)) {
      const cached = JSON.parse(readFileSync(cacheFile, "utf-8"));
      return { data: cached, fromCache: true };
    }
    throw err;
  }
}

/** 确保目录存在 */
export function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}

/** 读取 JSON 文件 */
export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

/** 写入 JSON 文件 */
export function writeJson(path: string, data: unknown): void {
  ensureDir(dirname(path));
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

/** 生成 Skill ID */
export function makeSkillId(sourceId: string, repo: string, path: string): string {
  const clean = `${sourceId}-${repo}-${path}`
    .replace(/[^a-zA-Z0-9\-_.]/g, "-")
    .replace(/-+/g, "-")
    .toLowerCase();
  return clean;
}

/** 检测文本语言 */
export function detectLang(text: string): "zh" | "en" | "mixed" | "unknown" {
  if (!text || text.trim().length === 0) return "unknown";
  const zhChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const total = text.replace(/\s/g, "").length;
  if (total === 0) return "unknown";
  const ratio = zhChars / total;
  if (ratio > 0.3) return "zh";
  if (ratio > 0.05) return "mixed";
  return "en";
}

/** 解析 YAML frontmatter（简单实现，不依赖外部库） */
export function parseFrontmatter(content: string): {
  frontmatter: Record<string, unknown>;
  body: string;
} {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: content };
  }

  const yamlStr = match[1];
  const body = match[2];
  const frontmatter: Record<string, unknown> = {};

  for (const line of yamlStr.split("\n")) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.substring(0, colonIdx).trim();
    let value: unknown = line.substring(colonIdx + 1).trim();

    // 处理数组
    if (typeof value === "string" && value.startsWith("[") && value.endsWith("]")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""));
    }
    // 处理布尔值
    else if (value === "true") value = true;
    else if (value === "false") value = false;
    // 处理数字
    else if (typeof value === "string" && /^\d+$/.test(value)) value = parseInt(value, 10);
    // 去掉引号
    else if (typeof value === "string") {
      value = value.replace(/^["']|["']$/g, "");
    }

    frontmatter[key] = value;
  }

  return { frontmatter, body };
}
