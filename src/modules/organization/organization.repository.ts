import { and, asc, eq, ilike, or, sql } from "drizzle-orm";

import { db } from "../../db/index.js";
import { member } from "../../db/schema/organization.js";
import { profiles } from "../../db/schema/profile.js";
import { users } from "../../db/schema/users.js";
import type { ListPeopleInput, Person } from "./organization.types.js";

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export class OrganizationRepository {
  /** Everyone in the workspace, with what the People page shows about them. */
  async listPeople(input: ListPeopleInput): Promise<Person[]> {
    const conditions = [eq(member.organizationId, input.organizationId)];

    if (input.search) {
      const pattern = `%${escapeLike(input.search)}%`;
      conditions.push(
        or(
          ilike(users.name, pattern),
          ilike(users.email, pattern),
          ilike(member.jobTitle, pattern),
        )!,
      );
    }

    if (input.teamId) {
      conditions.push(
        sql`exists (select 1 from team_members tm where tm.user_id = ${member.userId} and tm.team_id = ${input.teamId})`,
      );
    }

    if (input.role) conditions.push(eq(member.role, input.role));

    return db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        photoUrl: profiles.photoUrl,
        role: member.role,
        jobTitle: member.jobTitle,
        location: profiles.location,
        skills: profiles.skills,
        // Every team the person belongs to, by name.
        teams: sql<string[]>`coalesce((
          select array_agg(t.name order by t.name)
          from team_members tm
          join teams t on t.id = tm.team_id
          where tm.user_id = ${member.userId} and t.organization_id = ${input.organizationId}
        ), '{}')`,
      })
      .from(member)
      .innerJoin(users, eq(users.id, member.userId))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(...conditions))
      .orderBy(asc(users.name));
  }
}
