/**
 * 站点级常量：baseUrl、站点名、默认描述。
 * 所有 SEO / canonical / JSON-LD / Sitemap 统一从这里取值。
 */

export const SITE_URL = "https://xxjrq.github.io/skillsearch";
export const SITE_NAME = "SkillSearch";
export const SITE_NAME_ZH = "SkillSearch - 中文 Agent Skill 导航";
export const SITE_DESCRIPTION =
  "找到可信、热门、适合你的 Agent Skill。覆盖 Codex、Claude Code、Cursor、Gemini CLI 等主流 Agent 平台。";
export const GITHUB_REPO_URL = "https://github.com/xxjrq/skillsearch";

/** 拼接站内绝对 URL（自动处理斜杠） */
export function absoluteUrl(path: string): string {
  if (!path) return `${SITE_URL}/`;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}
