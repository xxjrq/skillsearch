"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 详情页分享按钮：优先使用 Web Share API，
 * 不可用时回退为复制当前页面链接。
 */
export default function ShareButton({
  title,
  text,
  className,
}: {
  title: string;
  text: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // 用户取消或 API 失败时回退到复制链接
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 剪贴板不可用时静默失败
    }
  }

  return (
    <button
      type="button"
      onClick={onShare}
      aria-label={copied ? "链接已复制" : `分享 ${title}`}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-gray-800 transition-colors hover:border-gray-300 hover:bg-gray-50",
        className,
      )}
    >
      {copied ? (
        <Check aria-hidden="true" className="h-4 w-4 text-green-600" />
      ) : (
        <Share2 aria-hidden="true" className="h-4 w-4 text-muted" />
      )}
      {copied ? "已复制链接" : "分享"}
    </button>
  );
}
