"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortKey =
  | "recommended"
  | "stars"
  | "trending7d"
  | "updated"
  | "newest"
  | "name";

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "recommended", label: "推荐" },
  { value: "stars", label: "GitHub Star" },
  { value: "trending7d", label: "7 日趋势" },
  { value: "updated", label: "最近更新" },
  { value: "newest", label: "最新收录" },
  { value: "name", label: "名称" },
];

export default function SortDropdown({
  value,
  onChange,
  className,
}: {
  value: SortKey;
  onChange: (value: SortKey) => void;
  className?: string;
}) {
  return (
    <label className={cn("relative inline-flex items-center", className)}>
      <span className="sr-only">排序方式</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="h-9 appearance-none rounded-lg border border-border bg-surface pl-3 pr-8 text-sm text-gray-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-muted"
      />
    </label>
  );
}
