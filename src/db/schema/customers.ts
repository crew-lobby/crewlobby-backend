import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { organization } from "./organization.js";

export const customerTypeEnum = pgEnum("customer_type", [
  "company",
  "government",
  "individual",
  "internal",
]);

export const customerStatusEnum = pgEnum("customer_status", [
  "active",
  "inactive",
]);

export const customerContractTypeEnum = pgEnum("customer_contract_type", [
  "fixed",
  "hourly",
  "retainer",
  "other",
]);

export type CustomerSocialLink = {
  platform: string;
  url: string;
};

export type CustomerContact = {
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  isPrimary: boolean;
};

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),

    name: varchar("name", { length: 150 }).notNull(),

    type: customerTypeEnum("type").notNull(),

    description: text("description"),

    status: customerStatusEnum("status").notNull().default("active"),

    industry: varchar("industry", { length: 80 }),

    contractType: customerContractTypeEnum("contract_type").notNull(),

    address: text("address"),

    city: varchar("city", { length: 100 }),

    state: varchar("state", { length: 100 }),

    country: varchar("country", { length: 100 }),

    timezone: varchar("timezone", { length: 64 }),

    website: text("website"),

    logoUrl: text("logo_url"),

    socialLinks: jsonb("social_links")
      .$type<CustomerSocialLink[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),

    contacts: jsonb("contacts")
      .$type<CustomerContact[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // "Unique per workspace", ignoring upper/lower case.
    uniqueIndex("customers_organization_name_unique").on(
      table.organizationId,
      sql`lower(${table.name})`,
    ),

    index("customers_organization_status_idx").on(
      table.organizationId,
      table.status,
    ),
  ],
);
