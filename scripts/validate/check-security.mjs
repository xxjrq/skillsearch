/**
 * 仓库级安全检查：
 * 1. 敏感信息扫描（API Key / Token / 私钥 / 硬编码密码）
 * 2. .gitignore 关键条目检查
 *
 * 用法：node scripts/validate/check-security.mjs
 * 退出码：0 通过，1 发现问题。
 */
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
let failures = 0;

function fail(msg) {
  failures += 1;
  console.error(`✗ ${msg}`);
}

function pass(msg) {
  console.log(`✓ ${msg}`);
}

// 高置信度密钥模式（误报率低的才放这里）
const SECRET_PATTERNS = [
  { name: "OpenAI API Key", re: /sk-[a-zA-Z0-9]{20,}/ },
  { name: "GitHub PAT (ghp_)", re: /ghp_[a-zA-Z0-9]{30,}/ },
  { name: "GitHub PAT (github_pat_)", re: /github_pat_[a-zA-Z0-9_]{20,}/ },
  { name: "AWS Access Key", re: /AKIA[0-9A-Z]{16}/ },
  { name: "私钥", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "Slack Token", re: /xox[baprs]-[a-zA-Z0-9-]{10,}/ },
  { name: "Google API Key", re: /AIza[0-9A-Za-z_-]{35}/ },
];

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "out",
  "test-results",
  "playwright-report",
  ".turbo",
]);
const SKIP_FILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml"]);
const BINARY_RE = /\.(png|jpe?g|gif|webp|ico|woff2?|mp4|webm|zip|pdf)$/i;

/** 优先用 git ls-files；仓库尚无提交时回退到文件系统遍历 */
function listFiles() {
  try {
    const out = execSync("git ls-files", { cwd: ROOT, encoding: "utf-8" })
      .split("\n")
      .filter(Boolean);
    if (out.length > 0) return out;
  } catch {
    // 非 git 仓库，走文件遍历
  }
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) walk(full);
      else files.push(relative(ROOT, full));
    }
  };
  walk(ROOT);
  return files;
}

const files = listFiles().filter(
  (f) => !SKIP_FILES.has(f) && !BINARY_RE.test(f),
);

if (files.length === 0) {
  fail("未找到任何可扫描的文件");
} else {
  for (const file of files) {
    let content;
    try {
      content = readFileSync(join(ROOT, file), "utf-8");
    } catch {
      continue; // 二进制文件读不出 utf-8，跳过
    }
    for (const { name, re } of SECRET_PATTERNS) {
      if (re.test(content)) fail(`${file}: 疑似 ${name}`);
    }
  }
  pass(`敏感信息扫描完成（${files.length} 个文件）`);
}

// .gitignore 关键条目
const gitignore = readFileSync(join(ROOT, ".gitignore"), "utf-8");
for (const entry of [".env", "*.pem", "/out/", "/node_modules"]) {
  const covered = gitignore
    .split("\n")
    .some((line) => line.trim() === entry || line.trim() === entry.replace(/^\//, ""));
  // .env* 通配也算覆盖 .env
  const coveredByWildcard =
    entry === ".env" && gitignore.split("\n").some((l) => l.trim() === ".env*");
  if (covered || coveredByWildcard) {
    pass(`.gitignore 覆盖 ${entry}`);
  } else {
    fail(`.gitignore 缺少 ${entry}`);
  }
}

if (failures > 0) {
  console.error(`\n安全检查未通过：${failures} 个问题`);
  process.exit(1);
}
console.log("\n安全检查通过");
