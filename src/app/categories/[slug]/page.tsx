import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createElement } from "react";
import { categories, getCategory } from "@/lib/taxonomy";
import { allSkills } from "@/lib/skills";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { getCategoryIcon } from "@/lib/category-icons";
import SkillBrowser from "@/components/SkillBrowser";
import JsonLd from "@/components/JsonLd";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) return {};
  const title = `${category.name_zh} Skill`;
  const description = category.description;
  const url = absoluteUrl(`/categories/${category.slug}/`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
    },
  };
}

export default async function CategoryPage({
  params,
}: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();

  const skills = allSkills.filter((s) => s.primary_category === slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${category.name_zh} Skill`,
    description: category.description,
    url: absoluteUrl(`/categories/${category.slug}/`),
    numberOfItems: skills.length,
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <JsonLd data={jsonLd} />

      {/* 面包屑 */}
      <nav aria-label="面包屑" className="text-sm text-muted">
        <Link href="/" className="hover:text-brand">
          首页
        </Link>
        <span aria-hidden="true"> / </span>
        <Link href="/categories/" className="hover:text-brand">
          分类
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-foreground">{category.name_zh}</span>
      </nav>

      <header className="mt-4">
        <div className="flex items-center gap-2">
          {createElement(getCategoryIcon(category.icon), {
            "aria-hidden": true,
            className: "h-6 w-6 text-brand",
          })}
          <h1 className="text-xl font-bold">{category.name_zh}</h1>
        </div>
        <p className="mt-1 text-sm text-muted">{category.description}</p>
        <p className="mt-1 text-sm text-muted">
          共 {skills.length} 个 Skill
        </p>
      </header>

      {/* 二级分类导航 */}
      {category.children.length > 0 && (
        <nav aria-label="二级分类" className="mt-4">
          <ul className="flex flex-wrap gap-1.5">
            {category.children.map((child) => (
              <li key={child.slug}>
                <span className="inline-flex items-center rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-gray-700">
                  {child.name_zh}
                </span>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-6">
        <SkillBrowser skills={skills} heading={`${category.name_zh} · 共`} />
      </div>
    </div>
  );
}
