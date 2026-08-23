"use client";

import { X } from "lucide-react";
import type { AgentSlug, VerificationStatus } from "@/lib/types";
import { VERIFICATION_LABELS } from "@/lib/types";
import { categories } from "@/lib/taxonomy";
import AgentFilter from "@/components/AgentFilter";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface Filters {
  category: string | null;
  agents: AgentSlug[];
  verification: VerificationStatus | null;
  license: string | null;
  language: "zh" | "en" | null;
  updatedWithin: "7d" | "30d" | "90d" | null;
  hasGithub: boolean | null;
}

export const emptyFilters: Filters = {
  category: null,
  agents: [],
  verification: null,
  license: null,
  language: null,
  updatedWithin: null,
  hasGithub: null,
};

const LICENSE_OPTIONS = ["MIT", "Apache-2.0", "BSD-3-Clause", "其他"];

const LANGUAGE_OPTIONS: { value: NonNullable<Filters["language"]>; label: string }[] = [
  { value: "zh", label: "中文" },
  { value: "en", label: "英文" },
];

const UPDATED_OPTIONS: { value: NonNullable<Filters["updatedWithin"]>; label: string }[] = [
  { value: "7d", label: "7 天内" },
  { value: "30d", label: "30 天内" },
  { value: "90d", label: "90 天内" },
];

const VERIFICATION_OPTIONS: VerificationStatus[] = [
  "official",
  "verified",
  "metadata-complete",
  "community",
  "pending",
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="border-b border-border pb-4 last:border-b-0 last:pb-0">
      <legend className="mb-2 text-sm font-medium text-foreground">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? null : opt.value)}
            className={cn(
              "rounded-lg border px-2.5 py-1 text-sm transition-colors",
              active
                ? "border-brand bg-blue-50 text-brand"
                : "border-border bg-surface text-gray-700 hover:border-gray-300",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 筛选面板：移动端为可开合抽屉（由父级控制 open），桌面端常驻侧栏。
 */
export default function FilterPanel({
  filters,
  onChange,
  onClose,
  className,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
  onClose?: () => void;
  className?: string;
}) {
  const update = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange({ ...filters, [key]: value });

  const hasActive =
    JSON.stringify(filters) !== JSON.stringify(emptyFilters);

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-lg border border-border bg-surface p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">筛选</h2>
        <div className="flex items-center gap-1">
          {hasActive && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange(emptyFilters)}
            >
              清除全部
            </Button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭筛选面板"
              className="rounded-lg p-1.5 text-muted hover:bg-gray-100 md:hidden"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <Section title="分类">
        <ChipGroup
          ariaLabel="按分类筛选"
          options={categories.map((c) => ({ value: c.slug, label: c.name_zh }))}
          value={filters.category}
          onChange={(v) => update("category", v)}
        />
      </Section>

      <Section title="Agent 平台">
        <AgentFilter
          selected={filters.agents}
          onChange={(list) => update("agents", list)}
        />
      </Section>

      <Section title="来源与核验">
        <ChipGroup
          ariaLabel="按核验状态筛选"
          options={VERIFICATION_OPTIONS.map((v) => ({
            value: v,
            label: VERIFICATION_LABELS[v],
          }))}
          value={filters.verification}
          onChange={(v) => update("verification", v)}
        />
      </Section>

      <Section title="许可证">
        <ChipGroup
          ariaLabel="按许可证筛选"
          options={LICENSE_OPTIONS.map((l) => ({ value: l, label: l }))}
          value={filters.license}
          onChange={(v) => update("license", v)}
        />
      </Section>

      <Section title="语言">
        <ChipGroup
          ariaLabel="按语言筛选"
          options={LANGUAGE_OPTIONS}
          value={filters.language}
          onChange={(v) => update("language", v)}
        />
      </Section>

      <Section title="最近更新">
        <ChipGroup
          ariaLabel="按更新时间筛选"
          options={UPDATED_OPTIONS}
          value={filters.updatedWithin}
          onChange={(v) => update("updatedWithin", v)}
        />
      </Section>

      <Section title="GitHub">
        <ChipGroup
          ariaLabel="按是否有 GitHub 仓库筛选"
          options={[
            { value: "yes" as const, label: "有仓库" },
            { value: "no" as const, label: "无仓库" },
          ]}
          value={
            filters.hasGithub === null ? null : filters.hasGithub ? "yes" : "no"
          }
          onChange={(v) =>
            update("hasGithub", v === null ? null : v === "yes")
          }
        />
      </Section>
    </div>
  );
}
