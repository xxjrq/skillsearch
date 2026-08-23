"use client";

import { Suspense, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { Skill } from "@/lib/types";
import { useSkillBrowser } from "@/lib/use-skill-browser";
import SkillCard from "@/components/SkillCard";
import SearchBar from "@/components/SearchBar";
import FilterPanel from "@/components/FilterPanel";
import SortDropdown from "@/components/SortDropdown";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * 「搜索 + 筛选 + 排序 + 卡片网格」的完整浏览视图，首页与列表页共用。
 *
 * 内部通过 useSkillBrowser 集成 FlexSearch 搜索、URL 状态同步与筛选排序；
 * useUrlStateSync 依赖 useSearchParams，因此外层必须包 Suspense（静态导出要求）。
 */
export default function SkillBrowser({
  skills,
  showSearch = true,
  heading,
}: {
  skills: Skill[];
  showSearch?: boolean;
  heading?: string;
}) {
  return (
    <Suspense fallback={<SkillBrowserFallback heading={heading} />}>
      <SkillBrowserInner skills={skills} showSearch={showSearch} heading={heading} />
    </Suspense>
  );
}

function SkillBrowserFallback({ heading }: { heading?: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <p className="text-sm text-muted">{heading ?? "共"} … 个 Skill</p>
    </div>
  );
}

function SkillBrowserInner({
  skills,
  showSearch,
  heading,
}: {
  skills: Skill[];
  showSearch: boolean;
  heading?: string;
}) {
  const browser = useSkillBrowser(skills);
  const [filterOpen, setFilterOpen] = useState(false);

  const hasQuery = browser.query.trim().length > 0;
  const hasFilters =
    JSON.stringify(browser.filters) !==
    JSON.stringify({
      category: null,
      agents: [],
      verification: null,
      license: null,
      language: null,
      updatedWithin: null,
      hasGithub: null,
    });

  return (
    <div className="flex flex-col gap-4">
      {showSearch && (
        <SearchBar value={browser.query} onChange={browser.setQuery} />
      )}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          className="md:hidden"
          onClick={() => setFilterOpen((v) => !v)}
          aria-expanded={filterOpen}
          aria-controls="filter-panel"
        >
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          筛选
        </Button>
        <p className="text-sm text-muted" role="status">
          {heading ?? "共"} {browser.results.length} 个 Skill
        </p>
        <SortDropdown value={browser.sort} onChange={browser.setSort} />
      </div>

      <div className="flex items-start gap-6">
        <aside
          id="filter-panel"
          className={cn(
            "w-full shrink-0 md:block md:w-64",
            filterOpen ? "block" : "hidden",
          )}
        >
          <FilterPanel
            filters={browser.filters}
            onChange={browser.setFilters}
            onClose={() => setFilterOpen(false)}
          />
        </aside>

        <div className="min-w-0 flex-1">
          {browser.results.length === 0 ? (
            <EmptyState
              title={
                hasQuery
                  ? `没有找到与「${browser.query.trim()}」匹配的 Skill`
                  : "当前筛选条件下没有 Skill"
              }
              description={
                hasQuery
                  ? "试试更短的关键词、换成英文名称，或清除部分筛选条件。"
                  : "试试放宽筛选条件，或清除全部筛选。"
              }
              actionLabel={
                hasQuery || hasFilters ? "清除搜索与筛选" : undefined
              }
              onAction={
                hasQuery || hasFilters
                  ? () => {
                      browser.resetFilters();
                      browser.setQuery("");
                    }
                  : undefined
              }
            />
          ) : (
            <ul
              role="list"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {browser.results.map((skill) => (
                <li key={skill.slug}>
                  <SkillCard skill={skill} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
