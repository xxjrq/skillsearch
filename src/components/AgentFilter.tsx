"use client";

import type { AgentSlug } from "@/lib/types";
import { agents } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

/**
 * Agent 平台快捷筛选（胶囊按钮组），可多选。
 */
export default function AgentFilter({
  selected,
  onChange,
  className,
}: {
  selected: AgentSlug[];
  onChange: (agents: AgentSlug[]) => void;
  className?: string;
}) {
  function toggle(agent: AgentSlug) {
    onChange(
      selected.includes(agent)
        ? selected.filter((a) => a !== agent)
        : [...selected, agent],
    );
  }

  return (
    <div
      role="group"
      aria-label="按 Agent 平台筛选"
      className={cn("flex flex-wrap gap-1.5", className)}
    >
      {agents.map((agent) => {
        const active = selected.includes(agent.slug);
        return (
          <button
            key={agent.slug}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(agent.slug)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors",
              active
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface text-gray-700 hover:border-gray-300",
            )}
          >
            {agent.name_zh}
          </button>
        );
      })}
    </div>
  );
}
