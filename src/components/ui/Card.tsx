import { cn } from "@/lib/utils";

export default function Card({
  as: Tag = "div",
  href,
  className,
  children,
}: {
  as?: "div" | "article" | "li";
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "rounded-lg border border-border bg-surface p-4",
        href &&
          "transition-colors hover:border-gray-300 focus-within:border-brand",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
