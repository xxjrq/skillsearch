import Link from "next/link";
import { categories } from "@/lib/taxonomy";
import { countByCategorySlug } from "@/lib/skills";
import { getCategoryIcon } from "@/lib/category-icons";

/**
 * 20 个一级分类入口网格，每个卡片显示图标、名称与实时数量。
 */
export default function CategoryGrid() {
  return (
    <ul
      role="list"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      {categories.map((category) => {
        const Icon = getCategoryIcon(category.icon);
        const count = countByCategorySlug(category.slug);
        return (
          <li key={category.slug}>
            <Link
              href={`/categories/${category.slug}/`}
              className="flex h-full flex-col gap-2 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-brand hover:bg-blue-50/40"
            >
              <Icon aria-hidden="true" className="h-5 w-5 text-brand" />
              <span className="text-sm font-medium text-foreground">
                {category.name_zh}
              </span>
              <span className="text-xs text-muted">{count} 个 Skill</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
