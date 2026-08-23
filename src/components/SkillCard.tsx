"use client";

import Link from "next/link";
import { Bookmark } from "lucide-react";
import type { Skill } from "@/lib/types";
import { categoryName } from "@/lib/taxonomy";
import { useFavorites } from "@/lib/use-favorites";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import EvidenceBar from "@/components/EvidenceBar";
import AgentBadge from "@/components/AgentBadge";

/**
 * Skill 卡片：名称、一句话作用、分类与标签、Agent 平台、证据条、收藏。
 * 整卡可点击进详情；收藏按钮独立可聚焦。
 * 收藏状态来自 localStorage（useFavorites），跨卡片与收藏页实时同步。
 */
export default function SkillCard({ skill }: { skill: Skill }) {
  const { hydrated, isFavorite, toggleFavorite } = useFavorites();
  const favorited = hydrated && isFavorite(skill.slug);
  const shownAgents = skill.compatible_agents.slice(0, 3);
  const hiddenCount = skill.compatible_agents.length - shownAgents.length;

  return (
    <Card as="article" className="relative flex h-full flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 font-mono text-base font-semibold leading-6">
          <Link
            href={`/skills/${skill.slug}/`}
            className="text-foreground after:absolute after:inset-0 hover:text-brand"
          >
            {skill.name}
          </Link>
        </h3>
        <button
          type="button"
          onClick={() => toggleFavorite(skill.slug)}
          aria-pressed={favorited}
          aria-label={favorited ? `取消收藏 ${skill.name}` : `收藏 ${skill.name}`}
          className="relative z-10 -mr-1 -mt-1 rounded-lg p-1.5 text-muted transition-colors hover:bg-gray-100 hover:text-star"
        >
          <Bookmark
            aria-hidden="true"
            className={
              favorited ? "h-4 w-4 fill-star text-star" : "h-4 w-4"
            }
          />
        </button>
      </div>

      <p className="text-sm leading-5 text-gray-700">
        {skill.summary_zh.split("，")[0]}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="category">{categoryName(skill.primary_category)}</Badge>
        {skill.tags.slice(0, 2).map((tag) => (
          <Badge key={tag} variant="outline">
            {tag}
          </Badge>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {shownAgents.map((agent) => (
          <AgentBadge key={agent} agent={agent} />
        ))}
        {hiddenCount > 0 && (
          <span className="text-[11px] text-muted">+{hiddenCount}</span>
        )}
      </div>

      <EvidenceBar skill={skill} className="mt-auto pt-1" />
    </Card>
  );
}
