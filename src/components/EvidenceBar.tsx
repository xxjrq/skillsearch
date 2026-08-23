import { Star, ShieldCheck, ClipboardCheck, Clock, BadgeCheck, CircleHelp, AlertTriangle, Archive } from "lucide-react";
import type { Skill } from "@/lib/types";
import { VERIFICATION_LABELS, SOURCE_KIND_LABELS } from "@/lib/types";
import { formatStars, formatUpdatedAt } from "@/data/mock-skills";
import { cn } from "@/lib/utils";

const verificationIcons: Record<Skill["verification_status"], React.ReactNode> = {
  official: <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5 text-brand" />,
  verified: <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-green-600" />,
  "metadata-complete": <ClipboardCheck aria-hidden="true" className="h-3.5 w-3.5 text-blue-600" />,
  community: <CircleHelp aria-hidden="true" className="h-3.5 w-3.5 text-muted" />,
  pending: <Clock aria-hidden="true" className="h-3.5 w-3.5 text-amber-600" />,
  incomplete: <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 text-amber-600" />,
  unmaintained: <Archive aria-hidden="true" className="h-3.5 w-3.5 text-muted" />,
};

/**
 * 证据条：来源类型 · Star · 许可证 · 更新时间 · 核验状态。
 * 无 GitHub 数据（Star/许可证/更新时间）时自动省略对应段，不显示占位。
 */
export default function EvidenceBar({
  skill,
  className,
}: {
  skill: Skill;
  className?: string;
}) {
  const stars = formatStars(skill.github_stars);
  const parts: React.ReactNode[] = [];

  parts.push(
    <span key="source">{SOURCE_KIND_LABELS[skill.source_kind]}</span>,
  );

  if (stars !== null) {
    parts.push(
      <span key="stars" className="inline-flex items-center gap-0.5">
        <Star
          aria-hidden="true"
          className="h-3.5 w-3.5 fill-star text-star"
        />
        <span className="sr-only">GitHub Star 数</span>
        {stars}
      </span>,
    );
  }

  if (skill.license && skill.license !== "未知") {
    parts.push(<span key="license">{skill.license}</span>);
  }

  parts.push(
    <span key="updated" className="inline-flex items-center gap-0.5">
      {formatUpdatedAt(skill.github_updated_at)}
    </span>,
  );

  parts.push(
    <span key="verification" className="inline-flex items-center gap-0.5">
      {verificationIcons[skill.verification_status]}
      {VERIFICATION_LABELS[skill.verification_status]}
    </span>,
  );

  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted",
        className,
      )}
      aria-label="证据信息"
    >
      {parts.map((part, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {i > 0 && (
            <span aria-hidden="true" className="text-gray-300">
              ·
            </span>
          )}
          {part}
        </span>
      ))}
    </p>
  );
}
