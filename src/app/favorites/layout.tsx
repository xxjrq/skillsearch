import type { Metadata } from "next";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "我的收藏",
  description: "你在 SkillSearch 收藏的 Agent Skill，数据仅保存在浏览器中。",
  alternates: { canonical: absoluteUrl("/favorites/") },
  openGraph: {
    title: `我的收藏 - ${SITE_NAME}`,
    description: "你在 SkillSearch 收藏的 Agent Skill。",
    url: absoluteUrl("/favorites/"),
    siteName: SITE_NAME,
  },
};

export default function FavoritesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
