import type { Metadata } from "next";
import { TrendingUp } from "lucide-react";
import { allSkills } from "@/lib/skills";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import TrendingBrowser from "@/components/TrendingBrowser";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "趋势榜",
  description: "最近更新最活跃的 Agent Skill，支持按 7 天、30 天、全部时间范围筛选。",
  alternates: { canonical: absoluteUrl("/trending/") },
  openGraph: {
    title: `趋势榜 - ${SITE_NAME}`,
    description: "最近更新最活跃的 Agent Skill。",
    url: absoluteUrl("/trending/"),
    siteName: SITE_NAME,
  },
};

export default function TrendingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "趋势榜",
    description: "最近更新最活跃的 Agent Skill。",
    url: absoluteUrl("/trending/"),
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <JsonLd data={jsonLd} />
      <h1 className="flex items-center gap-2 text-xl font-bold">
        <TrendingUp aria-hidden="true" className="h-5 w-5 text-brand" />
        趋势榜
      </h1>
      <p className="mt-1 text-sm text-muted">
        按 GitHub 最近更新时间排序，每日核对。无仓库数据的 Skill
        不参与趋势榜。
      </p>
      <TrendingBrowser skills={allSkills} />
    </div>
  );
}
