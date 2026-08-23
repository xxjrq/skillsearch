import type { AgentSlug } from "@/lib/types";
import { agentName } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

/** 各 Agent 平台的文字标识色（不使用假 Logo，统一用文字徽章） */
const agentStyles: Record<AgentSlug, string> = {
  codex: "bg-gray-900 text-white",
  "claude-code": "bg-orange-100 text-orange-800",
  cursor: "bg-sky-100 text-sky-800",
  "gemini-cli": "bg-blue-100 text-blue-800",
  opencode: "bg-emerald-100 text-emerald-800",
  openclaw: "bg-rose-100 text-rose-800",
  workbuddy: "bg-violet-100 text-violet-800",
  universal: "bg-gray-100 text-gray-700",
};

export default function AgentBadge({
  agent,
  className,
}: {
  agent: AgentSlug;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium leading-3",
        agentStyles[agent],
        className,
      )}
    >
      {agentName(agent)}
    </span>
  );
}
