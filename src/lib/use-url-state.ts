"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Filters } from "@/components/FilterPanel";
import type { SortKey } from "@/components/SortDropdown";
import type { AgentSlug, VerificationStatus } from "@/lib/types";
import { AGENT_SLUGS, VERIFICATION_STATUSES } from "@/lib/schemas/skill";

/**
 * 把「搜索词 + 筛选 + 排序」同步到 URL query，刷新/分享后状态可恢复。
 *
 * URL 格式（全部可选，缺省即默认值）：
 *   ?q=搜索词
 *   &category=programming
 *   &agent=codex,claude-code
 *   &status=official,verified
 *   &license=MIT,Apache-2.0
 *   &language=zh,en
 *   &sort=stars
 *   &has_github=true
 *
 * 多值参数用英文逗号分隔；单个值非法时忽略该值，全部非法时忽略该参数。
 * 写回 URL 使用 router.replace，不污染浏览器历史。
 */

const SORT_KEYS: SortKey[] = [
  "recommended",
  "stars",
  "trending7d",
  "updated",
  "newest",
  "name",
];

const LANGUAGES = ["zh", "en"] as const;

export interface BrowserUrlState {
  query: string;
  filters: Filters;
  sort: SortKey;
}

function parseList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function pickValid<T extends string>(values: string[], allowed: readonly T[]): T[] {
  return values.filter((v): v is T => (allowed as readonly string[]).includes(v));
}

/** 从 URLSearchParams 解析出浏览器状态（非法值静默丢弃） */
export function parseUrlState(searchParams: URLSearchParams): BrowserUrlState {
  const query = searchParams.get("q") ?? "";

  const categoryRaw = searchParams.get("category");
  const category = categoryRaw && categoryRaw.trim() ? categoryRaw.trim() : null;

  const agents = pickValid(parseList(searchParams.get("agent")), AGENT_SLUGS);

  const statusList = pickValid(
    parseList(searchParams.get("status")),
    VERIFICATION_STATUSES,
  );
  // 筛选面板是单选核验状态，取第一个合法值
  const verification: VerificationStatus | null = statusList[0] ?? null;

  const licenseList = parseList(searchParams.get("license"));
  const license = licenseList[0] ?? null;

  const languageList = pickValid(parseList(searchParams.get("language")), LANGUAGES);
  const language = languageList[0] ?? null;

  const sortRaw = searchParams.get("sort");
  const sort: SortKey = SORT_KEYS.includes(sortRaw as SortKey)
    ? (sortRaw as SortKey)
    : "recommended";

  const hasGithubRaw = searchParams.get("has_github");
  const hasGithub =
    hasGithubRaw === "true" ? true : hasGithubRaw === "false" ? false : null;

  return {
    query,
    filters: {
      category,
      agents: agents as AgentSlug[],
      verification,
      license,
      language,
      updatedWithin: null,
      hasGithub,
    },
    sort,
  };
}

/** 把状态序列化为 query string（空值不写入，保持 URL 干净） */
export function serializeUrlState(state: BrowserUrlState): string {
  const params = new URLSearchParams();
  const q = state.query.trim();
  if (q) params.set("q", q);
  if (state.filters.category) params.set("category", state.filters.category);
  if (state.filters.agents.length > 0)
    params.set("agent", state.filters.agents.join(","));
  if (state.filters.verification)
    params.set("status", state.filters.verification);
  if (state.filters.license) params.set("license", state.filters.license);
  if (state.filters.language) params.set("language", state.filters.language);
  if (state.sort !== "recommended") params.set("sort", state.sort);
  if (state.filters.hasGithub !== null)
    params.set("has_github", String(state.filters.hasGithub));
  const s = params.toString();
  return s ? `?${s}` : "";
}

/**
 * 在「URL → 状态」与「状态 → URL」之间保持同步的 hook。
 *
 * - 首次挂载时从 URL 读取一次初始状态（调用方据此初始化 useState）。
 * - 之后状态变化时 replace 写回 URL。
 * - 浏览器前进/后退导致 URL 变化时，把新状态回灌给调用方。
 */
export function useUrlStateSync(
  state: BrowserUrlState,
  onRestore: (state: BrowserUrlState) => void,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // 上一次由本 hook 写入的 query string，用于区分「自己写的」和「浏览器导航」
  const lastWritten = useRef<string | null>(null);
  const restoredFromUrl = useRef(false);
  // mount 轮跳过写回：restore effect 触发 setState 后，本轮 state 仍是旧值，
  // 若此时写回会用空状态覆盖 URL 中携带的 ?q= 等参数（静态导出下必现的竞态）
  const skipMountWrite = useRef(true);

  // 初始挂载：从 URL 恢复一次
  useEffect(() => {
    if (restoredFromUrl.current) return;
    restoredFromUrl.current = true;
    const initial = parseUrlState(new URLSearchParams(window.location.search));
    lastWritten.current = serializeUrlState(initial);
    onRestore(initial);
    // 仅在挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 状态变化 → 写回 URL
  useEffect(() => {
    if (skipMountWrite.current) {
      skipMountWrite.current = false;
      return;
    }
    const next = serializeUrlState(state);
    if (next === lastWritten.current) return;
    lastWritten.current = next;
    router.replace(`${pathname}${next}`, { scroll: false });
  }, [state, router, pathname]);

  // 浏览器前进/后退 → 回灌状态
  useEffect(() => {
    const current = `?${searchParams.toString()}`;
    if (current === lastWritten.current) return;
    lastWritten.current = current === "?" ? "" : current;
    onRestore(parseUrlState(new URLSearchParams(searchParams.toString())));
    // searchParams 变化时触发；onRestore 需为稳定引用
  }, [searchParams, onRestore]);

  const shareUrl = useCallback(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}${pathname}${serializeUrlState(state)}`;
  }, [pathname, state]);

  return { shareUrl };
}
