import { cn } from "@/lib/utils";

type BadgeVariant =
  | "default"
  | "category"
  | "official"
  | "verified"
  | "metadata-complete"
  | "community"
  | "pending"
  | "outline";

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-gray-100 text-gray-700",
  category: "bg-blue-50 text-blue-700",
  official: "bg-blue-600 text-white",
  verified: "bg-green-50 text-green-700",
  "metadata-complete": "bg-blue-50 text-blue-700",
  community: "bg-gray-100 text-gray-600",
  pending: "bg-amber-50 text-amber-700",
  outline: "border border-border bg-surface text-gray-600",
};

export default function Badge({
  variant = "default",
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium leading-4",
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
