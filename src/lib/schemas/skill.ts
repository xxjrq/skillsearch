import { z } from "zod";

// ── 枚举常量 ────────────────────────────────────────────────

export const PRIMARY_CATEGORY_SLUGS = [
  "programming",
  "languages-frameworks",
  "testing-quality",
  "devops-cloud",
  "ai-models-agents",
  "data-engineering",
  "security-privacy",
  "research-knowledge",
  "documents-office",
  "product-project",
  "design-ux",
  "media-av",
  "writing-content",
  "marketing-growth",
  "business-sales",
  "finance-legal",
  "automation-connectors",
  "education-learning",
  "personal-productivity",
  "industry-professional",
] as const;

export const AGENT_SLUGS = [
  "codex",
  "claude-code",
  "cursor",
  "gemini-cli",
  "opencode",
  "openclaw",
  "workbuddy",
  "universal",
] as const;

export const SOURCE_KINDS = [
  "official-repo",
  "author-repo",
  "awesome-index",
  "marketplace",
  "manual-submission",
] as const;

export const VERIFICATION_STATUSES = [
  "official",
  "verified",
  "metadata-complete",
  "community",
  "pending",
  "incomplete",
  "unmaintained",
] as const;

export const INSTALL_METHODS = [
  "npm",
  "pip",
  "git-clone",
  "manual",
  "marketplace",
  "docker",
] as const;

export const LANGUAGES = ["zh", "en"] as const;

// ── Zod Schemas ─────────────────────────────────────────────

export const primaryCategorySchema = z.enum(PRIMARY_CATEGORY_SLUGS);
export const agentSlugSchema = z.enum(AGENT_SLUGS);
export const sourceKindSchema = z.enum(SOURCE_KINDS);
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export const installMethodSchema = z.enum(INSTALL_METHODS);
export const languageSchema = z.enum(LANGUAGES);

const idPattern =
  /^(github:[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\/.+|marketplace:[a-z0-9-]+\/[a-zA-Z0-9_.-]+\/[a-z0-9-]+)$/;

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const skillSchema = z
  .object({
    id: z
      .string()
      .regex(idPattern, "id 格式必须为 github:<owner>/<repo>/<path> 或 marketplace:<platform>/<publisher>/<slug>"),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(slugPattern, "slug 必须为小写字母、数字和连字符"),
    name: z.string().min(1).max(200),
    summary_zh: z.string().min(1).max(500),
    summary_zh_quality: z.enum(["needs_review"]).optional(),
    summary_en: z.string().max(500).nullable(),
    primary_category: primaryCategorySchema,
    secondary_categories: z
      .array(z.string().min(1))
      .min(1, "至少 1 个二级分类")
      .refine((arr) => new Set(arr).size === arr.length, "二级分类不得重复"),
    tags: z
      .array(z.string().min(1))
      .min(2, "至少 2 个任务标签")
      .refine((arr) => new Set(arr).size === arr.length, "标签不得重复"),
    languages: z
      .array(languageSchema)
      .min(1)
      .refine((arr) => new Set(arr).size === arr.length, "语言不得重复"),
    compatible_agents: z
      .array(agentSlugSchema)
      .min(1)
      .refine((arr) => new Set(arr).size === arr.length, "Agent 平台不得重复"),
    source_kind: sourceKindSchema,
    source_url: z.string().url("source_url 必须是合法 URL"),
    repository_url: z.string().url().nullable(),
    skill_path: z.string().nullable(),
    publisher: z.string().min(1),
    official: z.boolean(),
    license: z.string().min(1),
    github_stars: z.number().int().min(0).nullable(),
    github_forks: z.number().int().min(0).nullable(),
    github_updated_at: z.string().datetime({ offset: true }).nullable(),
    collected_at: z.string().datetime({ offset: true }),
    verification_status: verificationStatusSchema,
    install_methods: z
      .array(installMethodSchema)
      .min(1)
      .refine((arr) => new Set(arr).size === arr.length, "安装方式不得重复"),
    risk_notes: z.string().nullable(),
  })
  .strict();

export type Skill = z.infer<typeof skillSchema>;

// ── 分类体系 Schema ─────────────────────────────────────────

export const secondaryCategorySchema = z.object({
  slug: z.string().min(1).regex(slugPattern),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
});

export const primaryCategorySchemaFull = z.object({
  slug: primaryCategorySchema,
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  icon: z.string().min(1),
  description: z.string().min(1),
  children: z.array(secondaryCategorySchema).min(1),
});

export const categoriesSchema = z.array(primaryCategorySchemaFull);

export type SecondaryCategory = z.infer<typeof secondaryCategorySchema>;
export type PrimaryCategory = z.infer<typeof primaryCategorySchemaFull>;

// ── Agent 平台 Schema ───────────────────────────────────────

export const agentSchema = z.object({
  slug: agentSlugSchema,
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  icon: z.string().min(1),
  description: z.string().min(1),
});

export const agentsSchema = z.array(agentSchema);

export type Agent = z.infer<typeof agentSchema>;

// ── 标签别名 Schema ─────────────────────────────────────────

export const tagAliasesSchema = z.object({
  description: z.string(),
  aliases: z.record(z.string(), z.array(z.string())),
});

export type TagAliases = z.infer<typeof tagAliasesSchema>;
