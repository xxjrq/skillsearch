"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { allSkills } from "@/lib/skills";
import { suggestSkills } from "@/lib/search";
import { agents } from "@/lib/taxonomy";
import SearchBar from "@/components/SearchBar";
import SkillBrowser from "@/components/SkillBrowser";
import CategoryGrid from "@/components/CategoryGrid";
import { cn } from "@/lib/utils";

const QUICK_TABS = [
  { key: "recommended", label: "推荐" },
  { key: "trending", label: "趋势上升" },
  { key: "official", label: "官方" },
  { key: "updated", label: "最近更新" },
] as const;

const HOME_AGENT_SLUGS = [
  "codex",
  "claude-code",
  "cursor",
  "gemini-cli",
  "workbuddy",
] as const;

const HOME_PAGE_SIZE = 24;

function filterByTab(tab: (typeof QUICK_TABS)[number]["key"]) {
  let result: typeof allSkills;
  switch (tab) {
    case "official":
      result = allSkills.filter((s) => s.verification_status === "official");
      break;
    case "trending":
      result = [...allSkills].sort((a, b) =>
        (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
      );
      break;
    case "updated":
      result = [...allSkills].sort((a, b) =>
        (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
      );
      break;
    case "recommended":
    default:
      result = allSkills;
      break;
  }
  // 首页只展示精选前 N 条
  return result.slice(0, HOME_PAGE_SIZE);
}

export default function HomePageInner() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<(typeof QUICK_TABS)[number]["key"]>(
    "recommended",
  );
  const [suggestOpen, setSuggestOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggestions = useMemo(
    () => (query.trim() ? suggestSkills(allSkills, query, 5) : []),
    [query],
  );

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSuggestOpen(false);
    router.push(`/skills/?q=${encodeURIComponent(query)}`);
  }

  function onSuggestSelect(slug: string) {
    setSuggestOpen(false);
    router.push(`/skills/${slug}/`);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      {/* Hero：一个主要任务——搜索 */}
      <section className="flex flex-col items-center gap-5 py-12 text-center sm:py-16">
        <h1 className="max-w-2xl text-2xl font-bold leading-snug tracking-tight sm:text-3xl">
          找到可信、热门、适合你的 Agent Skill
        </h1>
        <form
          onSubmit={onSearchSubmit}
          role="search"
          className="relative w-full max-w-xl"
        >
          <div
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => {
              // 延迟关闭，让点击建议项先生效
              blurTimer.current = setTimeout(() => setSuggestOpen(false), 150);
            }}
          >
            <SearchBar value={query} onChange={setQuery} autoFocus />
          </div>
          {suggestOpen && suggestions.length > 0 && (
            <ul
              role="listbox"
              aria-label="搜索建议"
              className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-surface text-left shadow-lg"
            >
              {suggestions.map((skill) => (
                <li key={skill.slug} role="option" aria-selected="false">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (blurTimer.current) clearTimeout(blurTimer.current);
                      onSuggestSelect(skill.slug);
                    }}
                    className="flex w-full flex-col gap-0.5 px-4 py-2.5 hover:bg-gray-50"
                  >
                    <span className="font-mono text-sm font-medium text-foreground">
                      {skill.name}
                    </span>
                    <span className="line-clamp-1 text-xs text-muted">
                      {skill.summary_zh.split("，")[0]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {HOME_AGENT_SLUGS.map((slug) => {
            const agent = agents.find((a) => a.slug === slug);
            if (!agent) return null;
            return (
              <Link
                key={slug}
                href={`/agents/${slug}/`}
                className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-gray-700 transition-colors hover:border-brand hover:text-brand"
              >
                {agent.name_zh}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 快捷分区 + 卡片列表 */}
      <section aria-labelledby="home-skills" className="pb-12">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Skill 分区"
            className="flex gap-1 overflow-x-auto"
          >
            {QUICK_TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === t.key
                    ? "bg-gray-900 text-white"
                    : "text-gray-700 hover:bg-gray-100",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Link
            href="/skills/"
            className="shrink-0 text-sm font-medium text-brand hover:underline"
          >
            查看全部 →
          </Link>
        </div>
        <h2 id="home-skills" className="sr-only">
          Skill 列表
        </h2>
        <SkillBrowser skills={filterByTab(tab)} showSearch={false} />
      </section>

      {/* 分类入口 */}
      <section aria-labelledby="home-categories" className="border-t border-border py-12">
        <h2 id="home-categories" className="mb-4 text-lg font-semibold">
          按分类浏览
        </h2>
        <CategoryGrid />
      </section>
    </div>
  );
}
