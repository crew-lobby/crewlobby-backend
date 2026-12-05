import { and, eq, or, sql, type SQL } from "drizzle-orm";

import { db } from "../../db/index.js";
import { member } from "../../db/schema/organization.js";
import { projects } from "../../db/schema/projects.js";

export type ProjectAccess = {
  userId: string;
  /** Workspace owners and admins see every project, private or not. */
  isAdmin: boolean;
};

/** Loads who the requester is in this workspace. Never trusts the client. */
export async function getProjectAccess(
  organizationId: string,
  userId: string,
): Promise<ProjectAccess> {
  const [row] = await db
    .select({ role: member.role })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
    .limit(1);

  const roles = (row?.role ?? "").split(",").map((role) => role.trim());

  return {
    userId,
    isAdmin: roles.includes("admin") || roles.includes("owner"),
  };
}

/**
 * SQL condition: which projects this person may see.
 * Public ones, plus private ones where they are a project member or belong to
 * the linked team. Admins see everything (no condition).
 */
export function projectVisibilityCondition(access: ProjectAccess): SQL | undefined {
  if (access.isAdmin) return undefined;

  return or(
    eq(projects.visibility, "public"),
    sql`exists (select 1 from project_members pm where pm.project_id = ${projects.id} and pm.user_id = ${access.userId})`,
    sql`exists (select 1 from team_members tm where tm.team_id = ${projects.teamId} and tm.user_id = ${access.userId})`,
  );
}
