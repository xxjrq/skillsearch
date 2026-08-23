import type { Metadata } from "next";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import CategoryGrid from "@/components/CategoryGrid";

export const metadata: Metadata = {
  title: "全部分类",
  description: "SkillSearch 的 20 个一级分类，按场景找到合适的 Agent Skill。",
  alternates: { canonical: absoluteUrl("/categories/") },
  openGraph: {
    title: `全部分类 - ${SITE_NAME}`,
    description: "SkillSearch 的 20 个一级分类，按场景找到合适的 Agent Skill。",
    url: absoluteUrl("/categories/"),
    siteName: SITE_NAME,
  },
};

export default function CategoriesPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-bold">全部分类</h1>
      <p className="mt-1 text-sm text-muted">
        20 个一级分类，覆盖编码、文档、视频、办公等常见场景。
      </p>
      <div className="mt-6">
        <CategoryGrid />
      </div>
    </div>
  );
}
