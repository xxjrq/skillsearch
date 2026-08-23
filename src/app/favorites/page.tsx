"use client";

import { useMemo } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { allSkills } from "@/lib/skills";
import { useFavorites } from "@/lib/use-favorites";
import SkillCard from "@/components/SkillCard";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";

/**
 * 收藏页。收藏数据保存在浏览器 localStorage（useFavorites），
 * 仅客户端渲染；hydrated 前显示加载占位，避免 SSR/CSR 不一致。
 */
export default function FavoritesPage() {
  const { favorites, hydrated, clearFavorites } = useFavorites();

  const favoriteSkills = useMemo(() => {
    const bySlug = new Map(allSkills.map((s) => [s.slug, s]));
    return favorites
      .map((slug) => bySlug.get(slug))
      .filter((s): s is NonNullable<typeof s> => s !== undefined);
  }, [favorites]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Bookmark aria-hidden="true" className="h-5 w-5 text-star" />
          我的收藏
        </h1>
        {hydrated && favoriteSkills.length > 0 && (
          <Button variant="secondary" size="sm" onClick={clearFavorites}>
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            清空收藏
          </Button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">
        收藏只保存在你的浏览器中，不会上传。
      </p>

      <div className="mt-6">
        {!hydrated ? (
          <p className="text-sm text-muted" aria-busy="true">
            正在读取收藏…
          </p>
        ) : favoriteSkills.length === 0 ? (
          <EmptyState
            title="还没有收藏任何 Skill"
            description="在任意 Skill 卡片上点击书签图标，即可把它加入收藏。"
          />
        ) : (
          <>
            <p className="mb-3 text-sm text-muted" role="status">
              共 {favoriteSkills.length} 个收藏
            </p>
            <ul
              role="list"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {favoriteSkills.map((skill) => (
                <li key={skill.slug}>
                  <SkillCard skill={skill} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
