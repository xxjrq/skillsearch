import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from "@/lib/site";
import JsonLd from "@/components/JsonLd";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: "%s | SkillSearch",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    siteName: SITE_NAME,
    locale: "zh_CN",
  },
};

const navItems = [
  { href: "/categories/", label: "分类" },
  { href: "/trending/", label: "近期更新" },
  { href: "/skills/", label: "精选" },
  { href: "/submit/", label: "提交" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    sameAs: ["https://github.com/xxjrq/skillsearch"],
  };

  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <JsonLd data={organizationJsonLd} />
        <a href="#main-content" className="skip-link">
          跳到主要内容
        </a>
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 text-base font-bold tracking-tight"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white"
              >
                S
              </span>
              SkillSearch
            </Link>
            <nav
              aria-label="主导航"
              className="ml-2 hidden items-center gap-1 md:flex"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-1.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <span className="flex items-center rounded-lg border border-border text-xs">
                <span
                  aria-current="true"
                  className="rounded-l-lg bg-brand px-2 py-1 font-medium text-white"
                >
                  中文
                </span>
                <span
                  className="cursor-not-allowed px-2 py-1 text-muted"
                  title="英文版即将推出"
                >
                  EN
                </span>
              </span>
            </div>
          </div>
          {/* 移动端导航 */}
          <nav
            aria-label="移动端导航"
            className="flex items-center gap-1 overflow-x-auto border-t border-border px-4 py-1.5 md:hidden"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-lg px-3 py-1 text-sm text-gray-700 hover:bg-gray-100"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <main id="main-content" className="flex-1">
          {children}
        </main>

        <footer className="border-t border-border bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="max-w-md">
                <p className="text-sm font-semibold">SkillSearch</p>
                <p className="mt-2 text-sm leading-6 text-muted">
                  中文优先的 Agent Skill 导航站。数据来自公开仓库与官方文档，
                  标注核验状态与核对日期，不代表对任何 Skill
                  安全性或质量的担保。
                </p>
                <p className="mt-2 text-xs text-muted">
                  数据更新于 2026-08-23 · 每日自动核对
                </p>
              </div>
              <nav
                aria-label="页脚导航"
                className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm"
              >
                <Link href="/skills/" className="text-gray-700 hover:text-brand">
                  全部 Skill
                </Link>
                <Link
                  href="/trending/"
                  className="text-gray-700 hover:text-brand"
                >
                  近期更新
                </Link>
                <Link
                  href="/favorites/"
                  className="text-gray-700 hover:text-brand"
                >
                  我的收藏
                </Link>
                <Link href="/submit/" className="text-gray-700 hover:text-brand">
                  提交 Skill
                </Link>
                <Link href="/about/" className="text-gray-700 hover:text-brand">
                  关于与数据口径
                </Link>
                <a
                  href="https://github.com/xxjrq/skillsearch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-700 hover:text-brand"
                >
                  GitHub 仓库
                </a>
              </nav>
            </div>
            <p className="mt-6 border-t border-border pt-4 text-xs text-muted">
              免责声明：本站仅作信息索引，所有 Skill 的版权归原作者所有。
              使用前请自行审阅源代码与许可证。
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
