"use client";

import { useMemo, useState } from "react";
import type { Skill } from "@/lib/types";
import { formatStars, formatUpdatedAt } from "@/data/mock-skills";
import SkillCard from "@/components/SkillCard";
import EmptyState from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";

type RangeKey = "7d" | "30d" | "all";

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: "7d", label: "7 天" },
  { value: "30d", label: "30 天" },
  { value: "all", label: "全部" },
];

const RANGE_DAYS: Record<Exclude<RangeKey, "all">, number> = {
  "7d": 7,
  "30d": 30,
};

const TRENDING_LIMIT = 50;

/**
 * 近期更新：按 GitHub 仓库最后更新时间排序，支持 7 天 / 30 天 / 全部 筛选。
 * 无仓库数据的 Skill 不参与列表。最多展示前 50 条。
 */
export default function TrendingBrowser({ skills }: { skills: Skill[] }) {
  const [range, setRange] = useState<RangeKey>("30d");
  const [now] = useState(() => Date.now());

  const filtered = useMemo(() => {
    const withRepo = skills.filter((s) => s.github_updated_at !== null);
    let sorted: Skill[];
    if (range === "all") {
      sorted = [...withRepo].sort((a, b) =>
        (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
      );
    } else {
      const days = RANGE_DAYS[range];
      const cutoff = now - days * 24 * 60 * 60 * 1000;
      sorted = withRepo
        .filter((s) => new Date(s.github_updated_at!).getTime() >= cutoff)
        .sort((a, b) =>
          (b.github_updated_at ?? "").localeCompare(a.github_updated_at ?? ""),
        );
    }
    return sorted.slice(0, TRENDING_LIMIT);
  }, [skills, range, now]);

  return (
    <div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div
          role="group"
          aria-label="按时间范围筛选"
          className="flex gap-1 rounded-lg border border-border bg-surface p-0.5"
        >
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={range === opt.value}
              onClick={() => setRange(opt.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                range === opt.value
                  ? "bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted" role="status">
          {filtered.length} 个 Skill
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="近期更新数据积累中"
            description="当前时间范围内暂无足够活跃的 Skill，请切换时间范围或稍后再来。"
          />
        </div>
      ) : (
        <ol
          role="list"
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((skill, i) => (
            <li key={skill.slug} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-md bg-gray-900 text-xs font-bold text-white"
              >
                {i + 1}
              </span>
              <SkillCard skill={skill} />
              <p className="mt-1 pl-1 text-xs text-muted">
                {formatUpdatedAt(skill.github_updated_at)}
                {formatStars(skill.github_stars) !== null &&
                  ` · 累计 ${formatStars(skill.github_stars)} ★`}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
