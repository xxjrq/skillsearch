import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SkillSearch - 中文 Agent Skill 导航",
    short_name: "SkillSearch",
    description:
      "找到可信、热门、适合你的 Agent Skill。覆盖 Codex、Claude Code、Cursor、Gemini CLI 等主流平台。",
    lang: "zh-CN",
    start_url: "/skillsearch/",
    display: "standalone",
    background_color: "#FAFAFA",
    theme_color: "#2563EB",
    icons: [],
  };
}
