import { z } from "zod";

import { filtersParamSchema } from "../../shared/filters/filters.js";
import { projectRoleValues } from "./projects.roles.js";

export const projectStatusValues = [
  "active",
  "paused",
  "cancelled",
  "completed",
] as const;

export const projectVisibilityValues = ["public", "private"] as const;

export const projectPhaseValues = [
  "discovery",
  "build",
  "maintenance",
  "support",
] as const;

export const projectPriorityValues = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

const nullableDate = z
  .string()
  .date()
  .nullish()
  .transform((value) => value ?? null);

const projectFields = {
  customerId: z.string().uuid("Choose a customer"),
  teamId: z.string().uuid().nullish().transform((value) => value ?? null),
  projectManagerId: z.string().uuid().nullish().transform((value) => value ?? null),
  name: z.string().trim().min(1, "Name is required").max(150),
  code: z.string().trim().min(1, "Code is required").max(30),
  summary: nullableText(280),
  // Markdown.
  description: nullableText(20000),
  visibility: z.enum(projectVisibilityValues),
  status: z.enum(projectStatusValues),
  phase: z.enum(projectPhaseValues),
  priority: z.enum(projectPriorityValues),
  startDate: nullableDate,
  targetEndDate: nullableDate,
  closeDate: nullableDate,
  budgetAmount: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((value, context) => {
      if (value === null || value === undefined || value === "") return null;
      const amount = Number(value);
      if (!Number.isFinite(amount) || amount < 0) {
        context.addIssue({ code: "custom", message: "Budget must be 0 or more" });
        return z.NEVER;
      }
      return amount.toFixed(2);
    }),
  currencyCode: z.string().trim().length(3).toUpperCase(),
  progressPercent: z.number().int().min(0).max(100),
};

function datesAreOrdered(value: {
  startDate?: string | null;
  targetEndDate?: string | null;
}) {
  return !value.startDate || !value.targetEndDate || value.targetEndDate >= value.startDate;
}

const datesIssue = {
  message: "Target end date must be on or after the start date",
  path: ["targetEndDate"],
};

export const createProjectSchema = z
  .object({
    customerId: projectFields.customerId,
    name: projectFields.name,
    code: projectFields.code,
    teamId: projectFields.teamId,
    projectManagerId: projectFields.projectManagerId,
    summary: projectFields.summary,
    description: projectFields.description,
    visibility: projectFields.visibility.default("public"),
    status: projectFields.status.default("active"),
    phase: projectFields.phase.default("discovery"),
    priority: projectFields.priority.default("medium"),
    startDate: projectFields.startDate,
    targetEndDate: projectFields.targetEndDate,
    closeDate: projectFields.closeDate,
    budgetAmount: projectFields.budgetAmount,
    currencyCode: projectFields.currencyCode.default("USD"),
    progressPercent: projectFields.progressPercent.default(0),
  })
  .strict()
  .refine(datesAreOrdered, datesIssue);

export type CreateProjectSchema = z.infer<typeof createProjectSchema>;

// PATCH: every field optional and no defaults, so an update never silently
// resets a field that was not sent. Date order is re-checked in the service
// against the stored values.
export const updateProjectSchema = z
  .object(projectFields)
  .partial()
  .strict()
  .refine(datesAreOrdered, datesIssue);

export type UpdateProjectSchema = z.infer<typeof updateProjectSchema>;

export const projectSortByValues = [
  "name",
  "code",
  "customerId",
  "teamId",
  "status",
  "phase",
  "visibility",
  "priority",
  "startDate",
  "targetEndDate",
  "progressPercent",
  "createdAt",
] as const;

export const listProjectsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(projectSortByValues).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    // JSON list of {field, operator, value}; see shared/filters/filters.ts
    filters: filtersParamSchema,
  })
  .strict();

export type ListProjectsQuerySchema = z.infer<typeof listProjectsQuerySchema>;

export const projectIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type ProjectIdParamSchema = z.infer<typeof projectIdParamSchema>;

const roleSchema = z.enum(projectRoleValues as [string, ...string[]]);

export const projectMemberParamSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
});

export const addProjectMemberSchema = z
  .object({
    userId: z.string().uuid(),
    role: roleSchema,
  })
  .strict();

export const updateProjectMemberSchema = z
  .object({
    role: roleSchema,
  })
  .strict();

export const memberCandidatesQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const projectLinkTypeValues = [
  "production",
  "staging",
  "repository",
  "drive",
  "docs",
  "design",
  "other",
] as const;

/** Only http(s): blocks javascript:, data:, file: and similar. */
const linkUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048)
  .url("Enter a valid URL")
  .refine((value) => /^https?:\/\//i.test(value), {
    message: "URL must start with http:// or https://",
  });

export const createProjectLinkSchema = z
  .object({
    label: z.string().trim().min(1, "Label is required").max(100),
    url: linkUrlSchema,
    type: z.enum(projectLinkTypeValues).default("other"),
  })
  .strict();

export const updateProjectLinkSchema = z
  .object({
    label: z.string().trim().min(1, "Label is required").max(100),
    url: linkUrlSchema,
    type: z.enum(projectLinkTypeValues),
  })
  .partial()
  .strict();

export const projectLinkParamSchema = z.object({
  id: z.string().uuid(),
  linkId: z.string().uuid(),
});
