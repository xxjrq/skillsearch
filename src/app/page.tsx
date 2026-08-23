import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_NAME, SITE_DESCRIPTION, absoluteUrl } from "@/lib/site";
import JsonLd from "@/components/JsonLd";
import HomePageInner from "./HomePageInner";

export const metadata: Metadata = {
  title: `${SITE_NAME} - 找到可信、热门、适合你的 Agent Skill`,
  description: SITE_DESCRIPTION,
  alternates: { canonical: absoluteUrl("/") },
  openGraph: {
    title: `${SITE_NAME} - 找到可信、热门、适合你的 Agent Skill`,
    description: SITE_DESCRIPTION,
    url: absoluteUrl("/"),
    siteName: SITE_NAME,
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: absoluteUrl("/"),
  description: SITE_DESCRIPTION,
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${absoluteUrl("/skills/")}?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd} />
      <Suspense>
        <HomePageInner />
      </Suspense>
    </>
  );
}
