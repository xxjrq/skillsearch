/**
 * 向页面注入 JSON-LD 结构化数据。
 * 参考 Next.js 官方建议：<script type="application/ld+json"> + 转义 "<"。
 */
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
