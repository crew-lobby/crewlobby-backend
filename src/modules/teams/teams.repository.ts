import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../../db/index.js";
import { member, teams } from "../../db/schema/organization.js";
import { projects } from "../../db/schema/projects.js";
import {
  projectVisibilityCondition,
  type ProjectAccess,
} from "../projects/projects.access.js";
import { teamMembers } from "../../db/schema/team-relations.js";
import { users } from "../../db/schema/users.js";
import {
  buildFilterConditions,
  combine,
  type FilterConfig,
  type FilterRule,
} from "../../shared/filters/filters.js";
import type {
  CreateTeamInput,
  MemberCandidate,
  PaginatedResult,
  Team,
  TeamListItem,
  TeamMember,
  TeamProject,
  TeamSortBy,
  UpdateTeamInput,
} from "./teams.types.js";

const filterConfig: FilterConfig = {
  name: { type: "text", column: teams.name },
  createdAt: { type: "date", column: teams.createdAt },
};

// The outer table is written out ("teams"."id"): in a single-table query drizzle
// renders column references unqualified, which would bind to the subquery's own table.
const memberCountSql = sql<number>`(select count(*)::int from team_members tm where tm.team_id = "teams"."id")`;
/** Projects linked to the team that this person is allowed to see. */
function projectCountSql(access: ProjectAccess) {
  const visibility = projectVisibilityCondition(access);

  return sql<number>`(select count(*)::int from projects where projects.team_id = "teams"."id"${visibility ? sql` and ${visibility}` : sql``})`;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export class TeamsRepository {
  async create(
    organizationId: string,
    data: Omit<CreateTeamInput, "memberIds">,
    memberIds: string[] = [],
  ): Promise<Team> {
    return db.transaction(async (tx) => {
      const [team] = await tx
        .insert(teams)
        .values({
          organizationId,
          name: data.name,
          description: data.description ?? null,
        })
        .returning();

      if (memberIds.length > 0) {
        await tx
          .insert(teamMembers)
          .values(memberIds.map((userId) => ({ teamId: team.id, userId })))
          .onConflictDoNothing();
      }

      return team;
    });
  }

  async findById(organizationId: string, teamId: string): Promise<Team | null> {
    const [team] = await db
      .select()
      .from(teams)
      .where(and(eq(teams.id, teamId), eq(teams.organizationId, organizationId)))
      .limit(1);

    return team ?? null;
  }

  async nameExists(
    organizationId: string,
    name: string,
    ignoreId?: string,
  ): Promise<boolean> {
    const conditions = [
      eq(teams.organizationId, organizationId),
      sql`lower(${teams.name}) = lower(${name})`,
    ];

    if (ignoreId) conditions.push(sql`${teams.id} <> ${ignoreId}`);

    const [row] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(...conditions))
      .limit(1);

    return Boolean(row);
  }

  async list(
    organizationId: string,
    query: {
      page: number;
      perPage: number;
      sortBy: TeamSortBy;
      sortOrder: "asc" | "desc";
      filters: FilterRule[];
    },
    access: ProjectAccess,
  ): Promise<PaginatedResult<TeamListItem>> {
    const projectCount = projectCountSql(access);
    const sortColumns = {
      name: teams.name,
      createdAt: teams.createdAt,
      memberCount: memberCountSql,
      projectCount,
    } as const;

    const where = combine([
      eq(teams.organizationId, organizationId),
      ...buildFilterConditions(query.filters, filterConfig),
    ]);

    const direction = query.sortOrder === "desc" ? desc : asc;

    const [items, [{ total }]] = await Promise.all([
      db
        .select({
          id: teams.id,
          organizationId: teams.organizationId,
          name: teams.name,
          description: teams.description,
          createdAt: teams.createdAt,
          updatedAt: teams.updatedAt,
          memberCount: memberCountSql,
          projectCount,
        })
        .from(teams)
        .where(where)
        .orderBy(direction(sortColumns[query.sortBy]), asc(teams.id))
        .limit(query.perPage)
        .offset((query.page - 1) * query.perPage),
      db.select({ total: count() }).from(teams).where(where),
    ]);

    return {
      data: items,
      pagination: {
        page: query.page,
        perPage: query.perPage,
        total,
        totalPages: Math.ceil(total / query.perPage),
      },
    };
  }

  async listMembers(organizationId: string, teamId: string): Promise<TeamMember[]> {
    return db
      .select({
        id: users.id,
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        jobTitle: member.jobTitle,
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .leftJoin(
        member,
        and(eq(member.userId, users.id), eq(member.organizationId, organizationId)),
      )
      .where(eq(teamMembers.teamId, teamId))
      .orderBy(asc(users.name));
  }

  async listProjects(
    organizationId: string,
    teamId: string,
    access: ProjectAccess,
  ): Promise<TeamProject[]> {
    return db
      .select({
        id: projects.id,
        name: projects.name,
        code: projects.code,
        status: projects.status,
      })
      .from(projects)
      .where(
        and(
          eq(projects.teamId, teamId),
          eq(projects.companyId, organizationId),
          projectVisibilityCondition(access),
        ),
      )
      .orderBy(asc(projects.name));
  }

  /** Which of these users really belong to the organization. */
  async findOrganizationUserIds(
    organizationId: string,
    userIds: string[],
  ): Promise<string[]> {
    if (userIds.length === 0) return [];

    const rows = await db
      .select({ userId: member.userId })
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          inArray(member.userId, userIds),
        ),
      );

    return rows.map((row) => row.userId);
  }

  async addMembers(teamId: string, userIds: string[]): Promise<void> {
    await db
      .insert(teamMembers)
      .values(userIds.map((userId) => ({ teamId, userId })))
      .onConflictDoNothing();
  }

  async removeMember(teamId: string, userId: string): Promise<boolean> {
    const [removed] = await db
      .delete(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
      .returning({ userId: teamMembers.userId });

    return Boolean(removed);
  }

  /** Organization members who are not yet in the team, filtered by name/email. */
  async listCandidates(
    organizationId: string,
    teamId: string,
    search: string | undefined,
    limit: number,
  ): Promise<MemberCandidate[]> {
    const conditions = [
      eq(member.organizationId, organizationId),
      notExists(
        db
          .select({ one: sql`1` })
          .from(teamMembers)
          .where(
            and(
              eq(teamMembers.teamId, teamId),
              eq(teamMembers.userId, member.userId),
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

  async update(
    organizationId: string,
    teamId: string,
    data: UpdateTeamInput,
  ): Promise<Team | null> {
    const [team] = await db
      .update(teams)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(teams.id, teamId), eq(teams.organizationId, organizationId)))
      .returning();

    return team ?? null;
  }

  async delete(organizationId: string, teamId: string): Promise<void> {
    await db
      .delete(teams)
      .where(and(eq(teams.id, teamId), eq(teams.organizationId, organizationId)));
  }
}
