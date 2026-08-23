/**
 * 极简静态文件服务器：把 out/ 挂载在 /skillsearch/ 下，
 * 模拟 GitHub Pages 项目页的 basePath 行为。
 *
 * - GET /skillsearch/          -> out/index.html
 * - GET /skillsearch/skills/x/ -> out/skills/x/index.html（trailingSlash 导出）
 * - 其他路径按文件系统解析，不存在返回 404。
 *
 * 仅供 `playwright test` 的 webServer 使用，不做任何缓存/压缩优化。
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT_DIR = join(ROOT, "out");
const BASE_PATH = "/skillsearch";
const PORT = Number(process.env.PORT ?? 4173);
const HOST = "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function resolveFile(urlPath) {
  // 只允许 basePath 下的请求；根路径重定向到 basePath（模拟 GitHub Pages）
  if (urlPath === "/" || urlPath === "") return { redirect: `${BASE_PATH}/` };
  if (!urlPath.startsWith(`${BASE_PATH}/`) && urlPath !== BASE_PATH) {
    return null;
  }
  let rel = decodeURIComponent(urlPath.slice(BASE_PATH.length)) || "/";
  // 防目录穿越
  const safe = normalize(rel).replace(/^(\.\.[/\\])+/, "");
  let file = join(OUT_DIR, safe);
  if (existsSync(file) && statSync(file).isDirectory()) {
    file = join(file, "index.html");
  } else if (!existsSync(file) && existsSync(`${file}.html`)) {
    file = `${file}.html`;
  } else if (!existsSync(file) && existsSync(join(file, "index.html"))) {
    file = join(file, "index.html");
  }
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return { file };
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);
  const result = resolveFile(url.pathname);
  if (result?.redirect) {
    res.writeHead(302, { Location: result.redirect });
    res.end();
    return;
  }
  if (!result) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not Found");
    return;
  }
  const type = MIME[extname(result.file).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, { "Content-Type": type });
  createReadStream(result.file).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`serving out/ at http://${HOST}:${PORT}${BASE_PATH}/`);
});
