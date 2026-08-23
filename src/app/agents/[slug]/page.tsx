import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { AgentSlug } from "@/lib/types";
import { agents, getAgent } from "@/lib/taxonomy";
import { allSkills } from "@/lib/skills";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import SkillBrowser from "@/components/SkillBrowser";
import JsonLd from "@/components/JsonLd";

export function generateStaticParams() {
  return agents.map((a) => ({ slug: a.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/agents/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const agent = getAgent(slug);
  if (!agent) return {};
  const title = `${agent.name_zh} Skill`;
  const description = `浏览所有兼容 ${agent.name_zh} 的 Agent Skill，含证据与核验状态。`;
  const url = absoluteUrl(`/agents/${agent.slug}/`);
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

export default async function AgentPage({
  params,
}: PageProps<"/agents/[slug]">) {
  const { slug } = await params;
  const agent = getAgent(slug);
  if (!agent) notFound();

  const skills = allSkills.filter((s) =>
    s.compatible_agents.includes(slug as AgentSlug),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${agent.name_zh} Skill`,
    description: agent.description,
    url: absoluteUrl(`/agents/${agent.slug}/`),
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
        <span className="text-foreground">{agent.name_zh}</span>
      </nav>

      <header className="mt-4">
        <h1 className="text-xl font-bold">兼容 {agent.name_zh} 的 Skill</h1>
        <p className="mt-1 text-sm text-muted">
          {agent.description} · 共 {skills.length} 个 Skill
        </p>
      </header>

      <div className="mt-6">
        <SkillBrowser skills={skills} heading={`${agent.name_zh} · 共`} />
      </div>
    </div>
  );
}
