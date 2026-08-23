import type { Metadata } from "next";
import { Suspense } from "react";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import SkillsPageInner from "./SkillsPageInner";

export const metadata: Metadata = {
  title: "全部 Skill",
  description: "浏览 SkillSearch 收录的全部 Agent Skill，支持搜索、筛选与排序。",
  alternates: { canonical: absoluteUrl("/skills/") },
  openGraph: {
    title: `全部 Skill - ${SITE_NAME}`,
    description: "浏览 SkillSearch 收录的全部 Agent Skill。",
    url: absoluteUrl("/skills/"),
    siteName: SITE_NAME,
  },
};

export default function SkillsPage() {
  return (
    <Suspense>
      <SkillsPageInner />
    </Suspense>
  );
}
