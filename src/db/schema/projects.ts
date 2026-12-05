import { sql } from "drizzle-orm";
import {
  char,
  check,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { customers } from "./customers.js";
import { organization, teams } from "./organization.js";
import { users } from "./users.js";

export const projectStatusEnum = pgEnum("project_status", [
  "active",
  "paused",
  "cancelled",
  "completed",
]);

export const projectVisibilityEnum = pgEnum("project_visibility", [
  "public",
  "private",
]);

export const projectPhaseEnum = pgEnum("project_phase", [
  "discovery",
  "build",
  "maintenance",
  "support",
]);

export const projectPriorityEnum = pgEnum("project_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    companyId: uuid("company_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),

    // RESTRICT: a customer that still has projects cannot be deleted.
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),

    teamId: uuid("team_id").references(() => teams.id, {
      onDelete: "set null",
    }),

    projectManagerId: uuid("project_manager_id").references(() => users.id, {
      onDelete: "set null",
    }),

    name: varchar("name", { length: 150 }).notNull(),

    code: varchar("code", { length: 30 }).notNull(),

    summary: varchar("summary", { length: 280 }),

    // Markdown.
    description: text("description"),

    visibility: projectVisibilityEnum("visibility").notNull().default("public"),

    status: projectStatusEnum("status").notNull().default("active"),

    phase: projectPhaseEnum("phase").notNull().default("discovery"),

    priority: projectPriorityEnum("priority").notNull().default("medium"),

    startDate: date("start_date"),

    targetEndDate: date("target_end_date"),

    // Set when the project is completed or cancelled.
    closeDate: date("close_date"),

    budgetAmount: numeric("budget_amount", { precision: 14, scale: 2 }),

    currencyCode: char("currency_code", { length: 3 })
      .notNull()
      .default("USD"),

    progressPercent: smallint("progress_percent").notNull().default(0),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    unique("projects_company_code_unique").on(table.companyId, table.code),

    check(
      "projects_valid_dates",
      sql`${table.targetEndDate} IS NULL OR ${table.startDate} IS NULL OR ${table.targetEndDate} >= ${table.startDate}`
    ),

    check(
      "projects_valid_budget",
      sql`${table.budgetAmount} IS NULL OR ${table.budgetAmount} >= 0`
    ),

    check(
      "projects_valid_progress",
      sql`${table.progressPercent} BETWEEN 0 AND 100`
    ),

    index("projects_company_status_idx").on(table.companyId, table.status),

    index("projects_manager_idx").on(table.projectManagerId),

    index("projects_customer_idx").on(table.customerId),

    index("projects_team_idx").on(table.teamId),

    index("projects_target_end_date_idx")
      .on(table.targetEndDate)
      .where(sql`${table.archivedAt} IS NULL`),
  ]
);
/** People who work on a project and the role each one has (one role per person). */
export const projectMembers = pgTable(
  "project_members",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Validated against PROJECT_ROLES in the API, not a DB enum, so the list is
    // configurable without a migration.
    role: varchar("role", { length: 40 }).notNull(),

    addedAt: timestamp("added_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    index("project_members_user_idx").on(table.userId),
  ],
);

export const projectLinkTypeEnum = pgEnum("project_link_type", [
  "production",
  "staging",
  "repository",
  "drive",
  "docs",
  "design",
  "other",
]);

/** Key URLs of a project (production site, repository, drive folder...). */
export const projectLinks = pgTable(
  "project_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),

    label: varchar("label", { length: 100 }).notNull(),

    url: text("url").notNull(),

    type: projectLinkTypeEnum("type").notNull().default("other"),

    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("project_links_project_idx").on(table.projectId)],
);
