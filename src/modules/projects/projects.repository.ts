import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../../db/index.js";
import { customers } from "../../db/schema/customers.js";
import { member, teams } from "../../db/schema/organization.js";
import {
  projectLinks,
  projectMembers,
  projectPhaseEnum,
  projectPriorityEnum,
  projectStatusEnum,
  projectVisibilityEnum,
  projects,
} from "../../db/schema/projects.js";
import { users } from "../../db/schema/users.js";
import {
  buildFilterConditions,
  combine,
  type FilterConfig,
} from "../../shared/filters/filters.js";
import {
  projectVisibilityCondition,
  type ProjectAccess,
} from "./projects.access.js";
import type {
  ListProjectsFilters,
  MemberCandidate,
  PaginatedResult,
  Project,
  ProjectLink,
  ProjectListItem,
  ProjectMember,
} from "./projects.types.js";

const filterConfig: FilterConfig = {
  customerId: { type: "id", column: projects.customerId },
  teamId: { type: "id", column: projects.teamId },
  name: { type: "text", column: projects.name },
  code: { type: "text", column: projects.code },
  status: { type: "enum", column: projects.status, values: projectStatusEnum.enumValues },
  phase: { type: "enum", column: projects.phase, values: projectPhaseEnum.enumValues },
  visibility: {
    type: "enum",
    column: projects.visibility,
    values: projectVisibilityEnum.enumValues,
  },
  priority: {
    type: "enum",
    column: projects.priority,
    values: projectPriorityEnum.enumValues,
  },
  startDate: { type: "date", column: projects.startDate },
  targetEndDate: { type: "date", column: projects.targetEndDate },
  closeDate: { type: "date", column: projects.closeDate },
  createdAt: { type: "date", column: projects.createdAt },
};

// Customer and team columns sort by the name people see, not by their ids.
const sortColumns = {
  name: projects.name,
  code: projects.code,
  customerId: customers.name,
  teamId: teams.name,
  status: projects.status,
  phase: projects.phase,
  visibility: projects.visibility,
  priority: projects.priority,
  startDate: projects.startDate,
  targetEndDate: projects.targetEndDate,
  progressPercent: projects.progressPercent,
  createdAt: projects.createdAt,
} as const;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export class ProjectsRepository {
  async create(data: typeof projects.$inferInsert): Promise<Project> {
    const [project] = await db.insert(projects).values(data).returning();

    return project;
  }

  /** A project, but only if this person is allowed to see it. */
  async findById(
    companyId: string,
    id: string,
    access: ProjectAccess,
  ): Promise<Project | null> {
    const [project] = await db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.id, id),
          eq(projects.companyId, companyId),
          projectVisibilityCondition(access),
        ),
      )
      .limit(1);

    return project ?? null;
  }

  async list(filters: ListProjectsFilters): Promise<PaginatedResult<ProjectListItem>> {
    const { page, perPage, companyId, access } = filters;

    const where = combine([
      eq(projects.companyId, companyId),
      ...(projectVisibilityCondition(access) ? [projectVisibilityCondition(access)!] : []),
      ...buildFilterConditions(filters.filters, filterConfig),
    ]);

    const direction = filters.sortOrder === "asc" ? asc : desc;

    const [items, [{ total }]] = await Promise.all([
      db
        .select({
          ...getTableColumns(projects),
          customerName: customers.name,
          teamName: teams.name,
        })
        .from(projects)
        .innerJoin(customers, eq(customers.id, projects.customerId))
        .leftJoin(teams, eq(teams.id, projects.teamId))
        .where(where)
        .orderBy(direction(sortColumns[filters.sortBy]), asc(projects.id))
        .limit(perPage)
        .offset((page - 1) * perPage),
      db.select({ total: count() }).from(projects).where(where),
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
    id: string,
    companyId: string,
    data: Partial<typeof projects.$inferInsert>,
  ): Promise<Project | null> {
    const [project] = await db
      .update(projects)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(projects.id, id), eq(projects.companyId, companyId)))
      .returning();

    return project ?? null;
  }

  async delete(id: string, companyId: string): Promise<boolean> {
    const [deleted] = await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.companyId, companyId)))
      .returning({ id: projects.id });

    return Boolean(deleted);
  }

  async findCustomer(companyId: string, customerId: string) {
    const [customer] = await db
      .select({
        id: customers.id,
        name: customers.name,
        type: customers.type,
        status: customers.status,
      })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, companyId)))
      .limit(1);

    return customer ?? null;
  }

  async findTeam(companyId: string, teamId: string) {
    const [team] = await db
      .select({ id: teams.id, name: teams.name })
      .from(teams)
      .where(and(eq(teams.id, teamId), eq(teams.organizationId, companyId)))
      .limit(1);

    return team ?? null;
  }

  async listMembers(projectId: string): Promise<ProjectMember[]> {
    return db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        role: projectMembers.role,
        addedAt: projectMembers.addedAt,
      })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, projectId))
      .orderBy(asc(users.name));
  }

  async isOrganizationMember(companyId: string, userId: string): Promise<boolean> {
    const [row] = await db
      .select({ id: member.id })
      .from(member)
      .where(and(eq(member.organizationId, companyId), eq(member.userId, userId)))
      .limit(1);

    return Boolean(row);
  }

  /** Returns false when the person already belongs to the project. */
  async addMember(projectId: string, userId: string, role: string): Promise<boolean> {
    const rows = await db
      .insert(projectMembers)
      .values({ projectId, userId, role })
      .onConflictDoNothing()
      .returning({ userId: projectMembers.userId });

    return rows.length > 0;
  }

  async updateMemberRole(projectId: string, userId: string, role: string): Promise<boolean> {
    const rows = await db
      .update(projectMembers)
      .set({ role })
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
      .returning({ userId: projectMembers.userId });

    return rows.length > 0;
  }

  async removeMember(projectId: string, userId: string): Promise<boolean> {
    const rows = await db
      .delete(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
      .returning({ userId: projectMembers.userId });

    return rows.length > 0;
  }

  /** Workspace members who are not on the project yet, filtered by name/email. */
  async listCandidates(
    companyId: string,
    projectId: string,
    search: string | undefined,
    limit: number,
  ): Promise<MemberCandidate[]> {
    const conditions = [
      eq(member.organizationId, companyId),
      notExists(
        db
          .select({ one: sql`1` })
          .from(projectMembers)
          .where(
            and(
              eq(projectMembers.projectId, projectId),
              eq(projectMembers.userId, member.userId),
            ),
          ),
      ),
    ];

    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      conditions.push(or(ilike(users.name, pattern), ilike(users.email, pattern))!);
    }

    return db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
      })
      .from(member)
      .innerJoin(users, eq(users.id, member.userId))
      .where(and(...conditions))
      .orderBy(asc(users.name))
      .limit(limit);
  }

  async listLinks(projectId: string): Promise<ProjectLink[]> {
    return db
      .select()
      .from(projectLinks)
      .where(eq(projectLinks.projectId, projectId))
      .orderBy(asc(projectLinks.createdAt), asc(projectLinks.id));
  }

  async countLinks(projectId: string): Promise<number> {
    const [{ total }] = await db
      .select({ total: count() })
      .from(projectLinks)
      .where(eq(projectLinks.projectId, projectId));

    return total;
  }

  async createLink(data: typeof projectLinks.$inferInsert): Promise<ProjectLink> {
    const [link] = await db.insert(projectLinks).values(data).returning();

    return link;
  }

  async updateLink(
    projectId: string,
    linkId: string,
    data: Partial<typeof projectLinks.$inferInsert>,
  ): Promise<ProjectLink | null> {
    const [link] = await db
      .update(projectLinks)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(projectLinks.id, linkId), eq(projectLinks.projectId, projectId)))
      .returning();

    return link ?? null;
  }

  async deleteLink(projectId: string, linkId: string): Promise<boolean> {
    const rows = await db
      .delete(projectLinks)
      .where(and(eq(projectLinks.id, linkId), eq(projectLinks.projectId, projectId)))
      .returning({ id: projectLinks.id });

    return rows.length > 0;
  }
}
