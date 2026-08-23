/**
 * 静态导出产物检查（GitHub Pages 发布前验收）。
 *
 * 用法：npm run build 之后执行 `npm run check:dist`（tsx scripts/validate/check-dist.ts）
 * 退出码：0 通过，1 发现问题。
 *
 * 检查项：
 * - index.html 与关键页面 HTML 存在
 * - _next/static 下 CSS/JS 存在
 * - HTML 中引用的本地资源（/skillsearch/ 前缀）全部存在，无 404
 * - 资源引用均带 basePath 前缀（无裸 /_next 引用）
 * - sitemap.xml 存在、为合法 XML、URL 均带 /skillsearch 前缀
 * - 随机抽样详情页 HTML 可独立打开（含完整 <html> 与标题）
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT = join(ROOT, "out");
const BASE = "/skillsearch";

let failures = 0;
let checks = 0;

function fail(msg: string) {
  failures += 1;
  console.error(`✗ ${msg}`);
}

function pass(msg: string) {
  checks += 1;
  console.log(`✓ ${msg}`);
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

// 1. 关键页面存在
const KEY_PAGES = [
  "index.html",
  "skills/index.html",
  "categories/index.html",
  "favorites/index.html",
  "trending/index.html",
  "submit/index.html",
  "about/index.html",
  "404.html",
];
for (const p of KEY_PAGES) {
  if (existsSync(join(OUT, p))) pass(`${p} 存在`);
  else fail(`缺少关键页面 ${p}`);
}

// 2. CSS/JS 产物存在
const staticDir = join(OUT, "_next", "static");
if (!existsSync(staticDir)) {
  fail("_next/static 目录不存在");
} else {
  const staticFiles = walk(staticDir);
  const jsCount = staticFiles.filter((f) => f.endsWith(".js")).length;
  const cssCount = staticFiles.filter((f) => f.endsWith(".css")).length;
  if (jsCount > 0) pass(`JS chunk ${jsCount} 个`);
  else fail("无 JS chunk");
  if (cssCount > 0) pass(`CSS 文件 ${cssCount} 个`);
  else fail("无 CSS 文件");
}

// 3. 全部 HTML 的本地资源引用检查（无 404、带 basePath 前缀）
const htmlFiles = walk(OUT).filter((f) => f.endsWith(".html"));
let refCount = 0;
let missing = 0;
let unprefixed = 0;
for (const file of htmlFiles) {
  const html = readFileSync(file, "utf-8");
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    // 裸 /_next 引用（未带 basePath）在 GitHub Pages 项目页会 404
    if (ref.startsWith("/_next") || ref.startsWith("/_static")) {
      unprefixed += 1;
      if (unprefixed <= 5)
        fail(`${relative(OUT, file)}: 资源未带 ${BASE} 前缀: ${ref}`);
      continue;
    }
    if (!ref.startsWith(`${BASE}/`)) continue; // 外链、锚点、相对路径跳过
    refCount += 1;
    const pathname = decodeURIComponent(ref.slice(BASE.length)).split("?")[0];
    const local = join(OUT, pathname);
    const exists =
      existsSync(local) ||
      existsSync(`${local}.html`) ||
      existsSync(join(local, "index.html"));
    if (!exists) {
      missing += 1;
      if (missing <= 10) fail(`${relative(OUT, file)}: 404 引用 ${ref}`);
    }
  }
}
if (unprefixed === 0) pass(`所有 _next 资源引用均带 ${BASE} 前缀`);
else fail(`共 ${unprefixed} 处资源引用缺少 ${BASE} 前缀`);
if (missing === 0) pass(`HTML 本地资源引用 ${refCount} 处，无 404`);
else fail(`共 ${missing} 处 404 资源引用`);

// 4. sitemap.xml 存在、合法、URL 带前缀
const sitemapPath = join(OUT, "sitemap.xml");
if (!existsSync(sitemapPath)) {
  fail("sitemap.xml 不存在");
} else {
  const xml = readFileSync(sitemapPath, "utf-8");
  if (!xml.startsWith("<?xml") || !xml.includes("<urlset")) {
    fail("sitemap.xml 格式非法（缺少 XML 声明或 urlset）");
  } else {
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (urls.length === 0) {
      fail("sitemap.xml 无任何 URL");
    } else {
      const bad = urls.filter((u) => !u.includes(`${BASE}/`) && !u.endsWith(BASE));
      if (bad.length === 0) pass(`sitemap.xml 含 ${urls.length} 个 URL，均带 ${BASE} 前缀`);
      else fail(`sitemap.xml 有 ${bad.length} 个 URL 缺少 ${BASE} 前缀，如 ${bad[0]}`);
    }
  }
}

// 5. 抽样详情页可独立打开（完整 HTML 文档 + 标题）
const skillsDir = join(OUT, "skills");
const skillPages = readdirSync(skillsDir).filter((d) => {
  const p = join(skillsDir, d);
  return statSync(p).isDirectory() && existsSync(join(p, "index.html"));
});
const sample = skillPages
  .sort(() => 0.5 - Math.random())
  .slice(0, Math.min(20, skillPages.length));
let sampleBad = 0;
for (const slug of sample) {
  const html = readFileSync(join(skillsDir, slug, "index.html"), "utf-8");
  if (!html.includes("<html") || !html.includes("<title>")) {
    sampleBad += 1;
    fail(`详情页 ${slug} HTML 不完整`);
  }
}
if (sampleBad === 0)
  pass(`抽样 ${sample.length} 个详情页均为完整 HTML（共 ${skillPages.length} 个）`);

console.log(`\n通过 ${checks} 项检查，${failures} 个失败`);
if (failures > 0) process.exit(1);
console.log("产物检查通过");
