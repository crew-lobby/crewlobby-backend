import { AppError } from "../../shared/errors/app-error.js";
import type { FilterRule } from "../../shared/filters/filters.js";
import { getProjectAccess } from "../projects/projects.access.js";
import { TeamsRepository } from "./teams.repository.js";
import type {
  CreateTeamInput,
  MemberCandidate,
  PaginatedResult,
  Team,
  TeamDetail,
  TeamListItem,
  TeamSortBy,
  UpdateTeamInput,
} from "./teams.types.js";

const DUPLICATE_NAME_MESSAGE = "A team with this name already exists";

export class TeamsService {
  constructor(private readonly repository = new TeamsRepository()) {}

  async create(organizationId: string, input: CreateTeamInput): Promise<Team> {
    if (await this.repository.nameExists(organizationId, input.name)) {
      throw new AppError(409, DUPLICATE_NAME_MESSAGE);
    }

    const memberIds = await this.assertOrganizationUsers(
      organizationId,
      input.memberIds ?? [],
    );

    return this.repository.create(
      organizationId,
      { name: input.name, description: input.description },
      memberIds,
    );
  }

  async list(
    organizationId: string,
    requesterId: string,
    query: {
      page: number;
      perPage: number;
      sortBy: TeamSortBy;
      sortOrder: "asc" | "desc";
      filters: FilterRule[];
    },
  ): Promise<PaginatedResult<TeamListItem>> {
    const access = await getProjectAccess(organizationId, requesterId);

    return this.repository.list(organizationId, query, access);
  }

  async getById(
    organizationId: string,
    teamId: string,
    requesterId: string,
  ): Promise<TeamDetail> {
    const team = await this.requireTeam(organizationId, teamId);
    const access = await getProjectAccess(organizationId, requesterId);

    const [members, projects] = await Promise.all([
      this.repository.listMembers(organizationId, teamId),
      this.repository.listProjects(organizationId, teamId, access),
    ]);

    return { ...team, members, projects };
  }

  async update(
    organizationId: string,
    teamId: string,
    input: UpdateTeamInput,
  ): Promise<Team> {
    if (Object.keys(input).length === 0) {
      throw new AppError(400, "No fields to update");
    }

    await this.requireTeam(organizationId, teamId);

    if (
      input.name &&
      (await this.repository.nameExists(organizationId, input.name, teamId))
    ) {
      throw new AppError(409, DUPLICATE_NAME_MESSAGE);
    }

    const team = await this.repository.update(organizationId, teamId, input);

    if (!team) throw new AppError(404, "Team not found");

    return team;
  }

  async delete(organizationId: string, teamId: string): Promise<void> {
    await this.requireTeam(organizationId, teamId);
    await this.repository.delete(organizationId, teamId);
  }

  async addMembers(
    organizationId: string,
    teamId: string,
    userIds: string[],
    requesterId: string,
  ): Promise<TeamDetail> {
    await this.requireTeam(organizationId, teamId);

    const validIds = await this.assertOrganizationUsers(organizationId, userIds);
    await this.repository.addMembers(teamId, validIds);

    return this.getById(organizationId, teamId, requesterId);
  }

  async removeMember(
    organizationId: string,
    teamId: string,
    userId: string,
  ): Promise<void> {
    await this.requireTeam(organizationId, teamId);

    const removed = await this.repository.removeMember(teamId, userId);

    if (!removed) throw new AppError(404, "This user is not in the team");
  }

  async listCandidates(
    organizationId: string,
    teamId: string,
    search: string | undefined,
    limit: number,
  ): Promise<MemberCandidate[]> {
    await this.requireTeam(organizationId, teamId);

    return this.repository.listCandidates(organizationId, teamId, search, limit);
  }

  private async requireTeam(organizationId: string, teamId: string) {
    const team = await this.repository.findById(organizationId, teamId);

    if (!team) throw new AppError(404, "Team not found");

    return team;
  }

  /** Only users that belong to this organization can join its teams. */
  private async assertOrganizationUsers(
    organizationId: string,
    userIds: string[],
  ): Promise<string[]> {
    const unique = [...new Set(userIds)];
    const valid = await this.repository.findOrganizationUserIds(
      organizationId,
      unique,
    );

    if (valid.length !== unique.length) {
      throw new AppError(400, "Some users do not belong to this organization");
    }

    return unique;
  }
}
