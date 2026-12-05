import { and, asc, count, desc, eq, ne, sql } from "drizzle-orm";

import { db } from "../../db/index.js";
import { projects } from "../../db/schema/projects.js";
import {
  customerContractTypeEnum,
  customerStatusEnum,
  customerTypeEnum,
  customers,
} from "../../db/schema/customers.js";
import {
  buildFilterConditions,
  combine,
  type FilterConfig,
} from "../../shared/filters/filters.js";
import type {
  CreateCustomerInput,
  Customer,
  ListCustomersQuery,
  PaginatedResult,
  UpdateCustomerInput,
} from "./customers.types.js";

const sortColumns = {
  name: customers.name,
  type: customers.type,
  status: customers.status,
  industry: customers.industry,
  contractType: customers.contractType,
  timezone: customers.timezone,
  createdAt: customers.createdAt,
} as const;

const filterConfig: FilterConfig = {
  name: { type: "text", column: customers.name },
  industry: { type: "text", column: customers.industry },
  timezone: { type: "text", column: customers.timezone },
  country: { type: "text", column: customers.country },
  type: { type: "enum", column: customers.type, values: customerTypeEnum.enumValues },
  status: {
    type: "enum",
    column: customers.status,
    values: customerStatusEnum.enumValues,
  },
  contractType: {
    type: "enum",
    column: customers.contractType,
    values: customerContractTypeEnum.enumValues,
  },
  createdAt: { type: "date", column: customers.createdAt },
};

export class CustomersRepository {
  async create(
    organizationId: string,
    data: CreateCustomerInput,
  ): Promise<Customer> {
    const [customer] = await db
      .insert(customers)
      .values({ ...data, organizationId })
      .returning();

    return customer;
  }

  async findById(
    organizationId: string,
    customerId: string,
  ): Promise<Customer | null> {
    const [customer] = await db
      .select()
      .from(customers)
      .where(
        and(
          eq(customers.id, customerId),
          eq(customers.organizationId, organizationId),
        ),
      )
      .limit(1);

    return customer ?? null;
  }

  /** Case-insensitive name lookup inside one workspace (optionally ignoring one id). */
  async nameExists(
    organizationId: string,
    name: string,
    ignoreId?: string,
  ): Promise<boolean> {
    const conditions = [
      eq(customers.organizationId, organizationId),
      sql`lower(${customers.name}) = lower(${name})`,
    ];

    if (ignoreId) conditions.push(ne(customers.id, ignoreId));

    const [row] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(...conditions))
      .limit(1);

    return Boolean(row);
  }

  async list(
    organizationId: string,
    query: ListCustomersQuery,
  ): Promise<PaginatedResult<Customer>> {
    const { page, perPage } = query;

    const where = combine([
      eq(customers.organizationId, organizationId),
      ...buildFilterConditions(query.filters, filterConfig),
    ]);
    const direction = query.sortOrder === "desc" ? desc : asc;

    const [items, [{ total }]] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(where)
        // customers.id as tiebreaker keeps pagination stable.
        .orderBy(direction(sortColumns[query.sortBy]), asc(customers.id))
        .limit(perPage)
        .offset((page - 1) * perPage),
      db.select({ total: count() }).from(customers).where(where),
    ]);

    return {
      data: items,
      pagination: {
        page,
        perPage,
        total,
        totalPages: Math.ceil(total / perPage),
      },
    };
  }

  async update(
    organizationId: string,
    customerId: string,
    data: UpdateCustomerInput,
  ): Promise<Customer | null> {
    const [customer] = await db
      .update(customers)
      .set({ ...data, updatedAt: new Date() })
      .where(
        and(
          eq(customers.id, customerId),
          eq(customers.organizationId, organizationId),
        ),
      )
      .returning();

    return customer ?? null;
  }

  async delete(organizationId: string, customerId: string): Promise<boolean> {
    const [deleted] = await db
      .delete(customers)
      .where(
        and(
          eq(customers.id, customerId),
          eq(customers.organizationId, organizationId),
        ),
      )
      .returning({ id: customers.id });

    return Boolean(deleted);
  }

  /** How many projects point at this customer. Delete is blocked while it is above 0. */
  async countLinkedProjects(
    organizationId: string,
    customerId: string,
  ): Promise<number> {
    const [{ total }] = await db
      .select({ total: count() })
      .from(projects)
      .where(
        and(eq(projects.customerId, customerId), eq(projects.companyId, organizationId)),
      );

    return total;
  }
}
