import { z } from "zod";

import { filtersParamSchema } from "../../shared/filters/filters.js";

export const customerTypeValues = [
  "company",
  "government",
  "individual",
  "internal",
] as const;

export const customerStatusValues = ["active", "inactive"] as const;

export const customerContractTypeValues = [
  "fixed",
  "hourly",
  "retainer",
  "other",
] as const;

export const customerSortByValues = [
  "name",
  "type",
  "status",
  "industry",
  "contractType",
  "timezone",
  "createdAt",
] as const;

function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value.includes("/") || value === "UTC";
  } catch {
    return false;
  }
}

/** Only http(s) URLs: blocks javascript:, data:, etc. */
const urlSchema = z
  .string()
  .trim()
  .max(500)
  .url("Invalid URL")
  .refine((value) => /^https?:\/\//i.test(value), {
    message: "URL must start with http:// or https://",
  });

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()\-.]{7,25}$/, "Invalid phone number");

const timezoneSchema = z
  .string()
  .trim()
  .refine(isValidTimezone, "Invalid IANA timezone (e.g. America/New_York)");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

export const socialLinkSchema = z
  .object({
    platform: z.string().trim().min(1, "Platform is required").max(50),
    url: urlSchema,
  })
  .strict();

export const contactSchema = z
  .object({
    name: z.string().trim().min(1, "Contact name is required").max(120),
    role: optionalText(120),
    email: z
      .string()
      .trim()
      .max(254)
      .email("Invalid email")
      .nullish()
      .or(z.literal("").transform(() => null))
      .transform((value) => value ?? null),
    phone: phoneSchema
      .nullish()
      .or(z.literal("").transform(() => null))
      .transform((value) => value ?? null),
    isPrimary: z.boolean().default(false),
  })
  .strict();

const contactsSchema = z
  .array(contactSchema)
  .max(50)
  .refine(
    (contacts) => contacts.filter((contact) => contact.isPrimary).length <= 1,
    { message: "Only one contact can be primary" },
  );

export const createCustomerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(150),
    type: z.enum(customerTypeValues),
    description: optionalText(5000),
    status: z.enum(customerStatusValues).default("active"),
    industry: optionalText(80),
    contractType: z.enum(customerContractTypeValues),
    address: optionalText(500),
    city: optionalText(100),
    state: optionalText(100),
    country: optionalText(100),
    timezone: timezoneSchema.nullish().transform((value) => value ?? null),
    website: urlSchema.nullish().transform((value) => value ?? null),
    logoUrl: urlSchema.nullish().transform((value) => value ?? null),
    socialLinks: z.array(socialLinkSchema).max(20).default([]),
    contacts: contactsSchema.default([]),
  })
  .strict();

export type CreateCustomerSchema = z.infer<typeof createCustomerSchema>;

// For PATCH every field is optional, but defaults must NOT be applied,
// otherwise an update would silently reset fields that were not sent.
export const updateCustomerSchema = z
  .object({
    name: createCustomerSchema.shape.name,
    type: createCustomerSchema.shape.type,
    description: createCustomerSchema.shape.description,
    status: z.enum(customerStatusValues),
    industry: createCustomerSchema.shape.industry,
    contractType: createCustomerSchema.shape.contractType,
    address: createCustomerSchema.shape.address,
    city: createCustomerSchema.shape.city,
    state: createCustomerSchema.shape.state,
    country: createCustomerSchema.shape.country,
    timezone: createCustomerSchema.shape.timezone,
    website: createCustomerSchema.shape.website,
    logoUrl: createCustomerSchema.shape.logoUrl,
    socialLinks: z.array(socialLinkSchema).max(20),
    contacts: contactsSchema,
  })
  .partial()
  .strict();

export type UpdateCustomerSchema = z.infer<typeof updateCustomerSchema>;

export const listCustomersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(customerSortByValues).default("name"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
    // JSON list of {field, operator, value}; see shared/filters/filters.ts
    filters: filtersParamSchema,
  })
  .strict();

export type ListCustomersQuerySchema = z.infer<typeof listCustomersQuerySchema>;

export const customerIdParamSchema = z.object({
  id: z.string().uuid(),
});
