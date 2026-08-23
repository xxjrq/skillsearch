"use client";

import { useCallback, useMemo, useState } from "react";
import type { Skill } from "@/lib/types";
import type { Filters } from "@/components/FilterPanel";
import { emptyFilters } from "@/components/FilterPanel";
import type { SortKey } from "@/components/SortDropdown";
import { searchSkills } from "@/lib/search";
import {
  useUrlStateSync,
  type BrowserUrlState,
} from "@/lib/use-url-state";

const WITHIN_DAYS: Record<NonNullable<Filters["updatedWithin"]>, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

function matchesFilters(skill: Skill, filters: Filters): boolean {
  if (filters.category && skill.primary_category !== filters.category)
    return false;
  if (
    filters.agents.length > 0 &&
    !filters.agents.some((a) => skill.compatible_agents.includes(a))
  )
    return false;
  if (filters.verification && skill.verification_status !== filters.verification)
    return false;
  if (filters.license) {
    if (filters.license === "其他") {
      if (["MIT", "Apache-2.0", "BSD-3-Clause"].includes(skill.license))
        return false;
    } else if (skill.license !== filters.license) {
      return false;
    }
  }
  if (filters.language && !skill.languages.includes(filters.language))
    return false;
  if (filters.updatedWithin) {
    if (!skill.github_updated_at) return false;
    const days = WITHIN_DAYS[filters.updatedWithin];
    const age =
      (Date.now() - new Date(skill.github_updated_at).getTime()) /
      (1000 * 60 * 60 * 24);
    if (age > days) return false;
  }
  if (filters.hasGithub !== null) {
    if (filters.hasGithub !== (skill.repository_url !== null)) return false;
  }
  return true;
}

const VERIFICATION_RANK: Record<Skill["verification_status"], number> = {
  official: 0,
  verified: 1,
  "metadata-complete": 2,
  community: 3,
  pending: 4,
  incomplete: 5,
  unmaintained: 6,
};

function sortSkills(skills: Skill[], sort: SortKey): Skill[] {
  const sorted = [...skills];
  switch (sort) {
    case "stars":
      return sorted.sort(
        (a, b) => (b.github_stars ?? -1) - (a.github_stars ?? -1),
      );
    case "trending7d":
      // 无独立 7 日字段时按最近更新时间近似
      return sorted.sort((a, b) =>
        (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
      );
    case "updated":
      return sorted.sort((a, b) =>
        (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
      );
    case "newest":
      return sorted.sort((a, b) =>
        b.collected_at.localeCompare(a.collected_at),
      );
    case "name":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case "recommended":
    default:
      return sorted.sort(
        (a, b) =>
          VERIFICATION_RANK[a.verification_status] -
            VERIFICATION_RANK[b.verification_status] ||
          (b.github_stars ?? -1) - (a.github_stars ?? -1),
      );
  }
}

/**
 * 搜索 + 筛选 + 排序 + URL 同步的组合状态，供首页与列表页复用。
 *
 * - 搜索走 FlexSearch（中文 CJK 分词），结果按相关度排序；
 *   无搜索词时按当前 sort 排序。
 * - 有搜索词时，用户选择的 sort 仍然生效（在相关度命中的子集上再排序）。
 * - URL 同步通过 useUrlStateSync：刷新/分享后状态可恢复。
 */
export function useSkillBrowser(allSkills: Skill[]) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<SortKey>("recommended");

  const restore = useCallback((state: BrowserUrlState) => {
    setQuery(state.query);
    setFilters(state.filters);
    setSort(state.sort);
  }, []);

  useUrlStateSync({ query, filters, sort }, restore);

  const results = useMemo(() => {
    const filtered = allSkills.filter((s) => matchesFilters(s, filters));
    const q = query.trim();
    if (!q) return sortSkills(filtered, sort);

    const matchedSlugs = new Set(searchSkills(allSkills, q));
    const matched = filtered.filter((s) => matchedSlugs.has(s.slug));
    // 搜索命中子集上再按当前 sort 排序；recommended 时保持 FlexSearch 相关度顺序
    if (sort === "recommended") {
      const order = new Map(
        searchSkills(allSkills, q).map((slug, i) => [slug, i] as const),
      );
      return matched.sort(
        (a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0),
      );
    }
    return sortSkills(matched, sort);
  }, [allSkills, query, filters, sort]);

  return {
    query,
    setQuery,
    filters,
    setFilters,
    sort,
    setSort,
    results,
    resetFilters: () => setFilters(emptyFilters),
  };
}
