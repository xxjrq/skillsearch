"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * 本地收藏（localStorage）。
 *
 * - key: `skillsearch-favorites`，值为 slug 数组 JSON。
 * - 通过 useSyncExternalStore 订阅外部存储：SSR/预渲染返回空集合，
 *   客户端水合后自动读到真实值，无需 setState-in-effect。
 * - 同一标签页内多个组件通过自定义事件 `skillsearch:favorites-changed`
 *   保持同步；跨标签页通过原生 `storage` 事件同步。
 */

const STORAGE_KEY = "skillsearch-favorites";
const CHANGE_EVENT = "skillsearch:favorites-changed";

function readFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return [];
  }
}

function writeFavorites(slugs: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // 隐私模式 / 配额满：静默失败，收藏功能降级为当次会话内有效
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

function subscribe(onStoreChange: () => void): () => void {
  markHydrated();
  function onStorage(e: StorageEvent) {
    if (e.key === STORAGE_KEY) onStoreChange();
  }
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

// hydrated 标志不需要真实事件源，subscribe 触发一次即可
function subscribeHydrated(onStoreChange: () => void): () => void {
  markHydrated();
  onStoreChange();
  return () => {};
}

// 缓存快照，避免 getSnapshot 每次返回新数组导致无限重渲染
let cachedRaw: string | null = null;
let cachedSnapshot: string[] = [];

function getSnapshot(): string[] {
  const list = readFavorites();
  const raw = JSON.stringify(list);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = list;
  }
  return cachedSnapshot;
}

function getServerSnapshot(): string[] {
  return [];
}

// 客户端是否已完成首次读取（useSyncExternalStore 水合后即视为已读取）
let hasHydrated = false;
function markHydrated() {
  hasHydrated = true;
}
function getHydrated(): boolean {
  return hasHydrated;
}
function getServerHydrated(): boolean {
  return false;
}

export interface UseFavorites {
  /** 已收藏 slug 列表（按加入顺序） */
  favorites: string[];
  /** 是否已在客户端水合（SSR 时为 false） */
  hydrated: boolean;
  isFavorite: (slug: string) => boolean;
  addFavorite: (slug: string) => void;
  removeFavorite: (slug: string) => void;
  toggleFavorite: (slug: string) => void;
  clearFavorites: () => void;
}

export function useFavorites(): UseFavorites {
  const favorites = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    getHydrated,
    getServerHydrated,
  );

  const isFavorite = useCallback(
    (slug: string) => favorites.includes(slug),
    [favorites],
  );

  const addFavorite = useCallback((slug: string) => {
    const current = readFavorites();
    if (current.includes(slug)) return;
    writeFavorites([...current, slug]);
  }, []);

  const removeFavorite = useCallback((slug: string) => {
    writeFavorites(readFavorites().filter((s) => s !== slug));
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    const current = readFavorites();
    writeFavorites(
      current.includes(slug)
        ? current.filter((s) => s !== slug)
        : [...current, slug],
    );
  }, []);

  const clearFavorites = useCallback(() => {
    writeFavorites([]);
  }, []);

  return {
    favorites,
    hydrated,
    isFavorite,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    clearFavorites,
  };
}
