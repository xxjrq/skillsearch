import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { absoluteUrl, SITE_NAME, GITHUB_REPO_URL } from "@/lib/site";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "关于",
  description: "SkillSearch 的数据口径、Star 统计口径、核验方法、数据来源与免责声明。",
  alternates: { canonical: absoluteUrl("/about/") },
  openGraph: {
    title: `关于 - ${SITE_NAME}`,
    description: "SkillSearch 的数据口径、核验方法与免责声明。",
    url: absoluteUrl("/about/"),
    siteName: SITE_NAME,
  },
};

const sections = [
  {
    title: "数据口径",
    body: [
      "Star 数、Fork 数、许可证与更新时间来自 GitHub 公开 API，每日定时核对，页面标注核对日期。",
      "「近期更新」按 GitHub 仓库最后更新时间排序，仅用于发现活跃项目，不代表质量排名。",
      "无 GitHub 仓库的 Skill 不显示 Star 与许可证，证据条只保留可核验的部分。",
    ],
  },
  {
    title: "Star 统计口径",
    body: [
      "页面展示的 Star 为仓库级数据，非单个 Skill 独立统计。",
      "同一仓库内的多个 Skill 共享该仓库的 Star 数，标注为「该 Star 由仓库内 Skill 共享」。",
      "未关联 GitHub 的 Skill 显示「暂无公开 Star 数据」，不显示为 0。",
    ],
  },
  {
    title: "核验方法",
    body: [
      "官方：由 Agent 平台或模型厂商官方仓库发布，来源链路完整。",
      "已人工核验：编辑人工核对功能描述与实际行为一致，并确认许可证与来源可达。当前版本中暂无此状态的记录。",
      "元数据完整：有 GitHub 仓库、Star 数据、已知许可证和安装说明，由系统自动判定，未经人工核验。",
      "社区收录：来自社区提交，通过自动格式与来源校验，尚未完成人工核验。",
      "待核验：信息不完整或来源近期变动，使用前请自行确认。",
    ],
  },
  {
    title: "数据来源",
    body: [
      "GitHub 公开仓库与 API（Star、Fork、许可证、更新时间）。",
      "Agent 平台官方文档与官方 Skill 仓库。",
      "社区 Awesome 索引与作者自荐提交。",
      "已采集来源：8 个；竞品/候选发现源：4 个（skills.sh、Agent Skills、SkillHub、SkillsMP）；已登记来源总计：12 个。",
      "所有来源均保留原始链接，可在详情页「来源信息」中查看。",
    ],
  },
  {
    title: "免责声明",
    body: [
      "本站仅作信息索引，不托管任何 Skill 代码，所有内容版权归原作者所有。",
      "收录与核验状态不构成对安全性、质量或合规性的担保，使用前请自行审阅源代码与许可证。",
      "如发现信息错误或侵权，请通过 GitHub Issue 联系，我们会在核实后更正或下架。",
    ],
  },
];

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `关于 ${SITE_NAME}`,
    description: "SkillSearch 的数据口径、核验方法与免责声明。",
    url: absoluteUrl("/about/"),
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <JsonLd data={jsonLd} />
      <h1 className="text-xl font-bold">关于 SkillSearch</h1>
      <p className="mt-1 text-sm text-muted">
        中文优先的 Agent Skill 导航站。只收录来源可核验的
        Skill，不展示广告，不接受付费置顶。
      </p>
      {sections.map((section) => (
        <section
          key={section.title}
          aria-labelledby={`about-${section.title}`}
          className="mt-8"
        >
          <h2
            id={`about-${section.title}`}
            className="text-base font-semibold"
          >
            {section.title}
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-gray-700">
            {section.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="about-contribute" className="mt-8">
        <h2 id="about-contribute" className="text-base font-semibold">
          贡献指南
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-700">
          欢迎提交新的 Skill、修正数据错误或改进分类体系。请阅读仓库中的
          CONTRIBUTING.md，或通过 GitHub Issue 提交建议。
        </p>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          前往 GitHub 仓库
        </a>
      </section>
    </div>
  );
}
