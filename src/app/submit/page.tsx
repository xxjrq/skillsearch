import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { absoluteUrl, SITE_NAME, GITHUB_REPO_URL } from "@/lib/site";
import Button from "@/components/ui/Button";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "提交 Skill",
  description: "如何向 SkillSearch 提交一个新的 Agent Skill：确认来源、准备结构化信息、提交 PR、等待人工核验。",
  alternates: { canonical: absoluteUrl("/submit/") },
  openGraph: {
    title: `提交 Skill - ${SITE_NAME}`,
    description: "如何向 SkillSearch 提交一个新的 Agent Skill。",
    url: absoluteUrl("/submit/"),
    siteName: SITE_NAME,
  },
};

const steps = [
  {
    title: "确认来源真实",
    body: "Skill 必须有可公开访问的来源：GitHub 仓库、官方文档或社区发布页。不接受无法核验的截图或二手转述。",
  },
  {
    title: "准备结构化信息",
    body: "按 schemas/skill.schema.json 准备名称、一句话作用、中文摘要、分类、兼容 Agent、许可证与来源链接。",
  },
  {
    title: "提交 Pull Request",
    body: "在 GitHub 仓库 fork 后新增 data/skills/<slug>.json，发起 PR。数据管线会自动校验格式与来源可达性。",
  },
  {
    title: "等待人工核验",
    body: "通过自动校验后进入人工核验队列，核对功能描述与实际行为是否一致。核验通过后标注「已核验」并上线。",
  },
];

const requirements = [
  "必须有公开可访问的来源链接（GitHub 仓库、官方文档或市场页面）。",
  "必须有明确的中文一句话作用说明，不超过 100 字。",
  "必须选择正确的一级分类和至少一个二级分类。",
  "必须标注兼容的 Agent 平台，不确定时选「通用」。",
  "必须填写许可证；无许可证的 Skill 需单独说明。",
  "不接受付费置顶、广告位或无法核验的「内部工具」。",
];

export default function SubmitPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "如何向 SkillSearch 提交 Skill",
    description: "向 SkillSearch 提交 Agent Skill 的 4 步流程。",
    step: steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.title,
      text: s.body,
    })),
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <JsonLd data={jsonLd} />
      <h1 className="text-xl font-bold">提交 Skill</h1>
      <p className="mt-1 text-sm text-muted">
        SkillSearch 只收录来源可核验的 Skill，不接受付费置顶。
      </p>

      {/* 4 步流程 */}
      <ol role="list" className="mt-6 flex flex-col gap-4">
        {steps.map((step, i) => (
          <li
            key={step.title}
            className="flex gap-4 rounded-lg border border-border bg-surface p-4"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white"
            >
              {i + 1}
            </span>
            <div>
              <h2 className="text-sm font-semibold">{step.title}</h2>
              <p className="mt-1 text-sm leading-6 text-gray-700">
                {step.body}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {/* 提交要求 */}
      <section aria-labelledby="submit-requirements" className="mt-8">
        <h2 id="submit-requirements" className="text-base font-semibold">
          提交要求
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-gray-700">
          {requirements.map((req) => (
            <li key={req}>{req}</li>
          ))}
        </ul>
      </section>

      {/* 数据格式 */}
      <section aria-labelledby="submit-format" className="mt-8">
        <h2 id="submit-format" className="text-base font-semibold">
          数据格式
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-700">
          所有 Skill 数据必须符合{" "}
          <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">
            schemas/skill.schema.json
          </code>{" "}
          定义的 JSON Schema。关键字段包括：
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-gray-700">
          <li><code className="font-mono text-xs">id</code>：唯一标识，格式为 github:owner/repo/path 或 marketplace:platform/publisher/slug</li>
          <li><code className="font-mono text-xs">slug</code>：URL 友好的小写标识</li>
          <li><code className="font-mono text-xs">summary_zh</code>：中文摘要（必填）</li>
          <li><code className="font-mono text-xs">primary_category</code> / <code className="font-mono text-xs">secondary_categories</code>：分类</li>
          <li><code className="font-mono text-xs">compatible_agents</code>：兼容的 Agent 平台</li>
          <li><code className="font-mono text-xs">source_url</code> / <code className="font-mono text-xs">repository_url</code>：来源与仓库地址</li>
          <li><code className="font-mono text-xs">license</code>：许可证</li>
        </ul>
        <p className="mt-2 text-sm leading-6 text-gray-700">
          完整字段说明见仓库{" "}
          <a
            href={`${GITHUB_REPO_URL}/blob/main/schemas/skill.schema.json`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand hover:underline"
          >
            schemas/skill.schema.json
          </a>
          。
        </p>
      </section>

      {/* 提交入口 */}
      <div className="mt-8 flex flex-wrap gap-3">
        <a
          href={`${GITHUB_REPO_URL}/issues/new?template=submit-skill.md`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button>
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            通过 Issue 模板提交
          </Button>
        </a>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button variant="secondary">
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            前往 GitHub 仓库
          </Button>
        </a>
      </div>
    </div>
  );
}
