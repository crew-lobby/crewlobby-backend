import { z } from "zod";

import { filtersParamSchema } from "../../shared/filters/filters.js";

const nameSchema = z.string().trim().min(1, "Team name is required").max(120);

const descriptionSchema = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((value) => (value ? value : null));

export const createTeamSchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema,
    memberIds: z.array(z.string().uuid()).max(200).optional(),
  })
  .strict();

export const updateTeamSchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema,
  })
  .partial()
  .strict();

export const teamSortByValues = [
  "name",
  "createdAt",
  "memberCount",
  "projectCount",
] as const;

export const listTeamsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(teamSortByValues).default("name"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
    filters: filtersParamSchema,
  })
  .strict();

export const teamIdParamSchema = z.object({ id: z.string().uuid() });

export const teamMemberParamSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
});

export const addTeamMembersSchema = z
  .object({
    userIds: z.array(z.string().uuid()).min(1).max(200),
  })
  .strict();

export const candidatesQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
