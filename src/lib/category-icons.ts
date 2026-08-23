import {
  Code,
  Layers,
  ShieldCheck,
  Server,
  Brain,
  Database,
  Lock,
  Search,
  FileText,
  Kanban,
  Palette,
  Image,
  PenTool,
  TrendingUp,
  Briefcase,
  Scale,
  Zap,
  GraduationCap,
  Target,
  Globe,
  type LucideIcon,
} from "lucide-react";

/** taxonomy JSON 中的 icon 字符串 → lucide 组件 */
export const categoryIconMap: Record<string, LucideIcon> = {
  code: Code,
  layers: Layers,
  "shield-check": ShieldCheck,
  server: Server,
  brain: Brain,
  database: Database,
  lock: Lock,
  search: Search,
  "file-text": FileText,
  kanban: Kanban,
  palette: Palette,
  image: Image,
  "pen-tool": PenTool,
  "trending-up": TrendingUp,
  briefcase: Briefcase,
  scale: Scale,
  zap: Zap,
  "graduation-cap": GraduationCap,
  target: Target,
  globe: Globe,
};

export function getCategoryIcon(icon: string): LucideIcon {
  return categoryIconMap[icon] ?? Code;
}
