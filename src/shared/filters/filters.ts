import {
  and,
  inArray,
  notInArray,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";

import { AppError } from "../errors/app-error.js";

/**
 * Generic list filtering shared by every list endpoint.
 *
 * The client sends `?filters=[{"field":"status","operator":"is","value":"active"}]`
 * (JSON). Each module declares which fields it allows and their types, so the
 * client can never filter on a column the module did not expose.
 */

export const filterOperators = [
  "is",
  "is_not",
  "contains",
  "not_contains",
  "is_any_of",
  "is_not_any_of",
  "before",
  "after",
  "between",
] as const;

export type FilterOperator = (typeof filterOperators)[number];

export const filterRuleSchema = z
  .object({
    field: z.string().min(1).max(60),
    operator: z.enum(filterOperators),
    value: z.union([z.string().max(200), z.array(z.string().max(200)).max(50)]),
  })
  .strict();

export type FilterRule = z.infer<typeof filterRuleSchema>;

const MAX_RULES = 20;

/** Zod schema for the `filters` query param: a JSON string holding a list of rules. */
export const filtersParamSchema = z
  .string()
  .optional()
  .transform((raw, context): FilterRule[] => {
    if (!raw) return [];

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      context.addIssue({ code: "custom", message: "filters must be valid JSON" });
      return z.NEVER;
    }

    const result = z.array(filterRuleSchema).max(MAX_RULES).safeParse(parsed);

    if (!result.success) {
      context.addIssue({ code: "custom", message: "Invalid filters" });
      return z.NEVER;
    }

    return result.data;
  });

export type FilterFieldConfig = {
  column: AnyColumn | SQL;
} & (
  | { type: "text" }
  | { type: "enum"; values: readonly string[] }
  | { type: "id" }
  | { type: "date" }
);

export type FilterConfig = Record<string, FilterFieldConfig>;

const operatorsByType: Record<FilterFieldConfig["type"], FilterOperator[]> = {
  text: ["is", "is_not", "contains", "not_contains"],
  enum: ["is", "is_not", "is_any_of", "is_not_any_of"],
  id: ["is", "is_not", "is_any_of", "is_not_any_of"],
  date: ["is", "is_not", "before", "after", "between"],
};

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function bad(message: string): never {
  throw new AppError(400, message);
}

function single(rule: FilterRule): string {
  if (typeof rule.value !== "string" || rule.value === "") {
    bad(`Filter "${rule.field}" needs a single value`);
  }
  return rule.value;
}

function list(rule: FilterRule): string[] {
  if (!Array.isArray(rule.value) || rule.value.length === 0) {
    bad(`Filter "${rule.field}" needs a list of values`);
  }
  return rule.value;
}

function isoDate(value: string, field: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    bad(`Filter "${field}" needs dates in YYYY-MM-DD format`);
  }
  return value;
}

function buildRule(rule: FilterRule, config: FilterConfig): SQL {
  const field = config[rule.field];

  if (!field) bad(`Cannot filter by "${rule.field}"`);

  if (!operatorsByType[field.type].includes(rule.operator)) {
    bad(`Operator "${rule.operator}" is not available for "${rule.field}"`);
  }

  const column = field.column;

  if (field.type === "text") {
    if (rule.operator === "contains") {
      return sql`${column} ILIKE ${`%${escapeLike(single(rule))}%`}`;
    }
    if (rule.operator === "not_contains") {
      return sql`coalesce(${column} NOT ILIKE ${`%${escapeLike(single(rule))}%`}, true)`;
    }
    if (rule.operator === "is") {
      return sql`lower(${column}) = lower(${single(rule)})`;
    }
    // is_not
    return sql`lower(${column}) IS DISTINCT FROM lower(${single(rule)})`;
  }

  if (field.type === "enum" || field.type === "id") {
    const check = (value: string) => {
      const valid =
        field.type === "enum"
          ? field.values.includes(value)
          : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

      if (!valid) bad(`Invalid value "${value}" for "${rule.field}"`);

      return value;
    };

    if (rule.operator === "is") {
      return sql`${column} = ${check(single(rule))}`;
    }
    if (rule.operator === "is_not") {
      return sql`${column} IS DISTINCT FROM ${check(single(rule))}`;
    }

    const values = list(rule).map(check);
    return rule.operator === "is_any_of"
      ? inArray(column as AnyColumn, values)
      : notInArray(column as AnyColumn, values);
  }

  // date: compare as calendar dates so timestamps and plain dates behave alike.
  if (rule.operator === "between") {
    const dates = list(rule);
    if (dates.length !== 2) bad(`Filter "${rule.field}" needs two dates`);
    const [from, to] = dates;
    return sql`${column}::date BETWEEN ${isoDate(from, rule.field)}::date AND ${isoDate(to, rule.field)}::date`;
  }

  const value = isoDate(single(rule), rule.field);

  switch (rule.operator) {
    case "before":
      return sql`${column}::date < ${value}::date`;
    case "after":
      return sql`${column}::date > ${value}::date`;
    case "is":
      return sql`${column}::date = ${value}::date`;
    default:
      return sql`${column}::date IS DISTINCT FROM ${value}::date`;
  }
}

/** Turns validated rules into SQL conditions (all rules are AND-ed together). */
export function buildFilterConditions(
  rules: FilterRule[],
  config: FilterConfig,
): SQL[] {
  return rules.map((rule) => buildRule(rule, config));
}

export function combine(conditions: SQL[]): SQL | undefined {
  return conditions.length > 0 ? and(...conditions) : undefined;
}
