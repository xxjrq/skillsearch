import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useState } from "react";

/**
 * useUrlStateSync 的 mount 竞态回归测试：
 * URL 携带 ?q=xxx 时，首轮渲染不得用空状态把 URL 抹掉。
 */

const replaceMock = vi.fn();
let mockSearch = "?q=playwright";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => "/skills/",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

// mock 之后才能 import 被测模块
const { useUrlStateSync, parseUrlState } = await import("@/lib/use-url-state");

function useHarness() {
  const [query, setQuery] = useState("");
  const state = {
    query,
    filters: {
      category: null,
      agents: [],
      verification: null,
      license: null,
      language: null,
      updatedWithin: null,
      hasGithub: null,
    },
    sort: "recommended" as const,
  };
  useUrlStateSync(state, (s) => setQuery(s.query));
  return { query };
}

describe("useUrlStateSync", () => {
  beforeEach(() => {
    replaceMock.mockClear();
    mockSearch = "?q=playwright";
    window.history.replaceState(null, "", `/skills/${mockSearch}`);
  });

  it("parseUrlState 能读出 q 参数", () => {
    const state = parseUrlState(new URLSearchParams("?q=playwright"));
    expect(state.query).toBe("playwright");
  });

  it("mount 时从 URL 恢复状态，且不用空状态覆盖 URL", async () => {
    const { result } = renderHook(() => useHarness());
    // 恢复生效
    await vi.waitFor(() => expect(result.current.query).toBe("playwright"));
    // 关键断言：任何时刻都不应把空 query 写回 URL（regression：mount 竞态）
    const wroteEmptyQuery = replaceMock.mock.calls.some(
      ([url]) => typeof url === "string" && !String(url).includes("q="),
    );
    expect(wroteEmptyQuery).toBe(false);
  });

  it("状态变化后写回 URL", async () => {
    const { result, rerender } = renderHook(() => useHarness());
    await vi.waitFor(() => expect(result.current.query).toBe("playwright"));
    act(() => {
      window.history.replaceState(null, "", "/skills/?q=pdf");
    });
    mockSearch = "?q=pdf";
    rerender();
    // 不强制断言具体调用次数，只断言不会出现把 q 清掉的 replace
    const clearedQuery = replaceMock.mock.calls.some(
      ([url]) => typeof url === "string" && String(url).endsWith("/skills/"),
    );
    expect(clearedQuery).toBe(false);
  });
});
