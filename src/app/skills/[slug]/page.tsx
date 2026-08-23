import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Star, GitFork, Clock } from "lucide-react";
import { allSkills, getSkillBySlug } from "@/lib/skills";
import { formatStars, formatUpdatedAt } from "@/data/mock-skills";
import { categoryName, agentName, getCategory } from "@/lib/taxonomy";
import { VERIFICATION_LABELS, SOURCE_KIND_LABELS } from "@/lib/types";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EvidenceBar from "@/components/EvidenceBar";
import AgentBadge from "@/components/AgentBadge";
import SkillCard from "@/components/SkillCard";
import FavoriteButton from "@/components/FavoriteButton";
import ShareButton from "@/components/ShareButton";
import JsonLd from "@/components/JsonLd";

export function generateStaticParams() {
  return allSkills.map((s) => ({ slug: s.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/skills/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const skill = getSkillBySlug(slug);
  if (!skill) return {};
  const title = `${skill.name} Skill`;
  const description = skill.summary_zh;
  const url = absoluteUrl(`/skills/${skill.slug}/`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: SITE_NAME,
    },
  };
}

const verificationBadgeVariant: Record<
  string,
  "official" | "verified" | "metadata-complete" | "pending" | "community"
> = {
  official: "official",
  verified: "verified",
  "metadata-complete": "metadata-complete",
  pending: "pending",
  incomplete: "pending",
  unmaintained: "community",
  community: "community",
};

const INSTALL_METHOD_LABELS: Record<string, string> = {
  npm: "npm",
  pip: "pip",
  "git-clone": "Git 克隆",
  manual: "手动安装",
  marketplace: "插件市场",
  docker: "Docker",
};

export default async function SkillDetailPage({
  params,
}: PageProps<"/skills/[slug]">) {
  const { slug } = await params;
  const skill = getSkillBySlug(slug);
  if (!skill) notFound();

  const category = getCategory(skill.primary_category);
  const stars = formatStars(skill.github_stars);
  const forks = formatStars(skill.github_forks);

  const related = allSkills
    .filter(
      (s) => s.slug !== skill.slug && s.primary_category === skill.primary_category,
    )
    .slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: skill.name,
    description: skill.summary_zh,
    applicationCategory: category?.name_en ?? "DeveloperApplication",
    operatingSystem: "Any",
    url: absoluteUrl(`/skills/${skill.slug}/`),
    ...(skill.repository_url
      ? { codeRepository: skill.repository_url }
      : {}),
    ...(skill.license && skill.license !== "未知"
      ? { license: skill.license }
      : {}),
    author: {
      "@type": "Organization",
      name: skill.publisher,
    },
    ...(skill.github_stars !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Math.min(5, Math.max(1, Math.round(skill.github_stars / 30000) + 1)),
            ratingCount: skill.github_stars,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <JsonLd data={jsonLd} />

      {/* 面包屑：首页 > 分类 > Skill */}
      <nav aria-label="面包屑" className="text-sm text-muted">
        <Link href="/" className="hover:text-brand">
          首页
        </Link>
        <span aria-hidden="true"> / </span>
        <Link
          href={`/categories/${skill.primary_category}/`}
          className="hover:text-brand"
        >
          {categoryName(skill.primary_category)}
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-foreground">{skill.name}</span>
      </nav>

      <header className="mt-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-mono text-2xl font-bold tracking-tight">
            {skill.name}
          </h1>
          <Badge variant={verificationBadgeVariant[skill.verification_status]}>
            {VERIFICATION_LABELS[skill.verification_status]}
          </Badge>
        </div>
        <p className="mt-2 text-lg text-gray-700">
          {skill.summary_zh.split("，")[0]}
        </p>

        {/* 证据条：来源类型 · 仓库 Star · 许可证 · 更新时间 · 核验状态 */}
        <EvidenceBar skill={skill} className="mt-3" />
        {skill.github_stars !== null ? (
          <p className="mt-1 text-xs text-muted">
            仓库 {stars} ★ · 该 Star 由仓库内 Skill 共享
          </p>
        ) : (
          <p className="mt-1 text-xs text-muted">
            未关联 GitHub · 暂无公开 Star 数据
          </p>
        )}

        {/* 收藏 / 分享 */}
        <div className="mt-4 flex items-center gap-2">
          <FavoriteButton slug={skill.slug} skillName={skill.name} />
          <ShareButton
            title={`${skill.name} - ${SITE_NAME}`}
            text={skill.summary_zh}
          />
        </div>
      </header>

      {/* 完整中文说明 */}
      <section aria-labelledby="detail-summary" className="mt-6">
        <h2 id="detail-summary" className="text-base font-semibold">
          简介
        </h2>
        <p className="mt-2 leading-7 text-gray-800">{skill.summary_zh}</p>
      </section>

      {/* 分类、标签与兼容 Agent */}
      <section aria-labelledby="detail-taxonomy" className="mt-6">
        <h2 id="detail-taxonomy" className="text-base font-semibold">
          分类与标签
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Link href={`/categories/${skill.primary_category}/`}>
            <Badge variant="category">{categoryName(skill.primary_category)}</Badge>
          </Link>
          {skill.tags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </div>
      </section>

      <section aria-labelledby="detail-agents" className="mt-6">
        <h2 id="detail-agents" className="text-base font-semibold">
          兼容 Agent
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {skill.compatible_agents.map((agent) => (
            <Link key={agent} href={`/agents/${agent}/`}>
              <AgentBadge agent={agent} />
            </Link>
          ))}
        </div>
      </section>

      {/* 来源信息 */}
      <section aria-labelledby="detail-source" className="mt-6">
        <h2 id="detail-source" className="text-base font-semibold">
          来源信息
        </h2>
        <div className="mt-2 rounded-lg border border-border bg-surface p-4 text-sm leading-7">
          <p>
            来源类型：{SOURCE_KIND_LABELS[skill.source_kind]} · 发布者：
            {skill.publisher}
          </p>
          <p>
            来源地址：
            <a
              href={skill.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 break-all text-brand hover:underline"
            >
              <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
              {skill.source_url}
            </a>
          </p>
          {skill.repository_url && (
            <p>
              仓库地址：
              <a
                href={skill.repository_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 break-all text-brand hover:underline"
              >
                <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
                {skill.repository_url}
              </a>
            </p>
          )}
          {skill.skill_path && (
            <p>
              Skill 路径：
              <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">
                {skill.skill_path}
              </code>
            </p>
          )}
        </div>
      </section>

      {/* 仓库数据（有 GitHub 时展示） */}
      {skill.repository_url && (
        <section aria-labelledby="detail-repo" className="mt-6">
          <h2 id="detail-repo" className="text-base font-semibold">
            仓库数据
          </h2>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Star aria-hidden="true" className="h-3.5 w-3.5 fill-star text-star" />
                GitHub Star
              </p>
              <p className="mt-1 text-lg font-semibold">
                {stars ?? "暂无"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                仓库级数据，由仓库内 Skill 共享
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <GitFork aria-hidden="true" className="h-3.5 w-3.5" />
                Fork
              </p>
              <p className="mt-1 text-lg font-semibold">
                {forks ?? "暂无"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                最近更新
              </p>
              <p className="mt-1 text-lg font-semibold">
                {formatUpdatedAt(skill.github_updated_at)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 许可证与核验 */}
      <section aria-labelledby="detail-license" className="mt-6">
        <h2 id="detail-license" className="text-base font-semibold">
          许可证与核验
        </h2>
        <div className="mt-2 rounded-lg border border-border bg-surface p-4 text-sm leading-7">
          <p>许可证：{skill.license}</p>
          <p>
            核验状态：{VERIFICATION_LABELS[skill.verification_status]} · 收录于{" "}
            {skill.collected_at.slice(0, 10)}
          </p>
          <p className="text-muted">
            兼容 {skill.compatible_agents.map(agentName).join("、")}
          </p>
        </div>
      </section>

      {/* 安装方法 / 查看来源 */}
      <section aria-labelledby="detail-install" className="mt-6">
        <h2 id="detail-install" className="text-base font-semibold">
          安装与使用
        </h2>
        <div className="mt-2 rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap gap-1.5">
            {skill.install_methods.map((m) => (
              <Badge key={m} variant="outline">
                {INSTALL_METHOD_LABELS[m] ?? m}
              </Badge>
            ))}
          </div>
          <div className="mt-3">
            <a
              href={skill.repository_url ?? skill.source_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                查看来源
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* 风险与适用边界 */}
      {skill.risk_notes && (
        <section aria-labelledby="detail-risk" className="mt-6">
          <h2 id="detail-risk" className="text-base font-semibold">
            风险与适用边界
          </h2>
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800">
            {skill.risk_notes}
          </p>
        </section>
      )}

      {/* 同分类相关 Skill 推荐（最多 6 个） */}
      {related.length > 0 && (
        <section aria-labelledby="detail-related" className="mt-10">
          <h2 id="detail-related" className="text-base font-semibold">
            同类 Skill
          </h2>
          <ul
            role="list"
            className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {related.map((s) => (
              <li key={s.slug}>
                <SkillCard skill={s} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
