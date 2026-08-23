"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 大搜索框。按 `/` 全局聚焦（输入框内不触发），Esc 失焦。
 */
export default function SearchBar({
  value,
  onChange,
  placeholder = "搜索任务、Skill 或 Agent",
  className,
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
      />
      <input
        ref={inputRef}
        type="search"
        role="searchbox"
        aria-label="搜索 Skill"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-12 w-full rounded-lg border border-border bg-surface pl-11 pr-12 text-base text-foreground shadow-none placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
      <kbd
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-gray-50 px-1.5 py-0.5 text-xs text-muted sm:block"
      >
        /
      </kbd>
    </div>
  );
}
