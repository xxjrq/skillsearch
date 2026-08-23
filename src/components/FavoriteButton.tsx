"use client";

import { Bookmark } from "lucide-react";
import { useFavorites } from "@/lib/use-favorites";
import { cn } from "@/lib/utils";

/**
 * 详情页收藏按钮。与卡片收藏共用 useFavorites（localStorage），
 * 跨页面实时同步；hydrated 前按未收藏渲染，避免 SSR/CSR 不一致。
 */
export default function FavoriteButton({
  slug,
  skillName,
  className,
}: {
  slug: string;
  skillName: string;
  className?: string;
}) {
  const { hydrated, isFavorite, toggleFavorite } = useFavorites();
  const favorited = hydrated && isFavorite(slug);

  return (
    <button
      type="button"
      onClick={() => toggleFavorite(slug)}
      aria-pressed={favorited}
      aria-label={favorited ? `取消收藏 ${skillName}` : `收藏 ${skillName}`}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-gray-800 transition-colors hover:border-gray-300 hover:bg-gray-50",
        favorited && "border-star/40 bg-amber-50 text-amber-700",
        className,
      )}
    >
      <Bookmark
        aria-hidden="true"
        className={cn(
          "h-4 w-4",
          favorited ? "fill-star text-star" : "text-muted",
        )}
      />
      {favorited ? "已收藏" : "收藏"}
    </button>
  );
}
