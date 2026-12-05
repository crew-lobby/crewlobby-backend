import { AppError } from "../../shared/errors/app-error.js";
import { getProjectAccess } from "./projects.access.js";
import { ProjectsRepository } from "./projects.repository.js";
import { PROJECT_ROLES } from "./projects.roles.js";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  MemberCandidate,
  PaginatedResult,
  Project,
  ProjectDetail,
  ProjectLink,
  ProjectLinkType,
  ProjectListItem,
  ProjectMember,
  ProjectStatus,
  UpdateProjectInput,
} from "./projects.types.js";

const MAX_LINKS_PER_PROJECT = 50;

const CLOSED_STATUSES: ProjectStatus[] = ["completed", "cancelled"];

function isUniqueViolation(error: unknown): boolean {
  const code =
    (error as { code?: string })?.code ??
    (error as { cause?: { code?: string } })?.cause?.code;

  return code === "23505";
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** close_date only exists on closed projects: filled in when closing, cleared when reopened. */
function resolveCloseDate(
  status: ProjectStatus,
  requested: string | null | undefined,
  stored: string | null,
): string | null {
  if (!CLOSED_STATUSES.includes(status)) return null;

  return requested ?? stored ?? today();
}

export class ProjectsService {
  constructor(private readonly repository = new ProjectsRepository()) {}

  async create(
    companyId: string,
    requesterId: string,
    data: CreateProjectInput,
  ): Promise<Project> {
    await this.assertCustomer(companyId, data.customerId);
    if (data.teamId) await this.assertTeam(companyId, data.teamId);
    if (data.projectManagerId) await this.assertWorkspaceUser(companyId, data.projectManagerId);

    const status = data.status ?? "active";

    try {
      const project = await this.repository.create({
        ...data,
        companyId,
        status,
        closeDate: resolveCloseDate(status, data.closeDate, null),
      });

      // The creator joins as project manager, so a private project they just made
      // does not vanish from their own lists.
      await this.repository.addMember(project.id, requesterId, "project_manager");

      return project;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, "A project with this code already exists");
      }
      throw error;
    }
  }

  async list(
    companyId: string,
    requesterId: string,
    query: ListProjectsQuery,
  ): Promise<PaginatedResult<ProjectListItem>> {
    const access = await getProjectAccess(companyId, requesterId);

    return this.repository.list({ ...query, companyId, access });
  }

  async getDetail(
    companyId: string,
    requesterId: string,
    id: string,
  ): Promise<ProjectDetail> {
    const project = await this.requireVisible(companyId, requesterId, id);

    const [customer, team, members, links] = await Promise.all([
      this.repository.findCustomer(companyId, project.customerId),
      project.teamId ? this.repository.findTeam(companyId, project.teamId) : null,
      this.repository.listMembers(project.id),
      this.repository.listLinks(project.id),
    ]);

    if (!customer) throw new AppError(404, "Project not found");

    return { ...project, customer, team, members, links };
  }

  async update(
    companyId: string,
    requesterId: string,
    id: string,
    data: UpdateProjectInput,
  ): Promise<Project> {
    if (Object.keys(data).length === 0) {
      throw new AppError(400, "No fields to update");
    }

    const existing = await this.requireVisible(companyId, requesterId, id);

    if (data.customerId) await this.assertCustomer(companyId, data.customerId);
    if (data.teamId) await this.assertTeam(companyId, data.teamId);
    if (data.projectManagerId) await this.assertWorkspaceUser(companyId, data.projectManagerId);

    // The schema checks the order only when both dates are sent; here it is
    // checked against what is stored too.
    const startDate = data.startDate !== undefined ? data.startDate : existing.startDate;
    const targetEndDate =
      data.targetEndDate !== undefined ? data.targetEndDate : existing.targetEndDate;

    if (startDate && targetEndDate && targetEndDate < startDate) {
      throw new AppError(400, "Target end date must be on or after the start date");
    }

    const patch: UpdateProjectInput = { ...data };

    if (data.status !== undefined || data.closeDate !== undefined) {
      patch.closeDate = resolveCloseDate(
        data.status ?? existing.status,
        data.closeDate,
        existing.closeDate,
      );
    }

    try {
      const project = await this.repository.update(id, companyId, patch);

      if (!project) throw new AppError(404, "Project not found");

      return project;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, "A project with this code already exists");
      }
      throw error;
    }
  }

  async delete(companyId: string, requesterId: string, id: string): Promise<void> {
    await this.requireVisible(companyId, requesterId, id);

    const deleted = await this.repository.delete(id, companyId);

    if (!deleted) throw new AppError(404, "Project not found");
  }

  getRoles() {
    return PROJECT_ROLES;
  }

  async addMember(
    companyId: string,
    requesterId: string,
    projectId: string,
    userId: string,
    role: string,
  ): Promise<ProjectMember[]> {
    await this.requireVisible(companyId, requesterId, projectId);

    if (!(await this.repository.isOrganizationMember(companyId, userId))) {
      throw new AppError(400, "This user does not belong to this workspace");
    }

    const added = await this.repository.addMember(projectId, userId, role);

    if (!added) {
      throw new AppError(409, "This person is already on the project");
    }

    return this.repository.listMembers(projectId);
  }

  async updateMemberRole(
    companyId: string,
    requesterId: string,
    projectId: string,
    userId: string,
    role: string,
  ): Promise<ProjectMember[]> {
    await this.requireVisible(companyId, requesterId, projectId);

    const updated = await this.repository.updateMemberRole(projectId, userId, role);

    if (!updated) throw new AppError(404, "This person is not on the project");

    return this.repository.listMembers(projectId);
  }

  async removeMember(
    companyId: string,
    requesterId: string,
    projectId: string,
    userId: string,
  ): Promise<void> {
    await this.requireVisible(companyId, requesterId, projectId);

    const removed = await this.repository.removeMember(projectId, userId);

    if (!removed) throw new AppError(404, "This person is not on the project");
  }

  async listCandidates(
    companyId: string,
    requesterId: string,
    projectId: string,
    search: string | undefined,
    limit: number,
  ): Promise<MemberCandidate[]> {
    await this.requireVisible(companyId, requesterId, projectId);

    return this.repository.listCandidates(companyId, projectId, search, limit);
  }

  async createLink(
    companyId: string,
    requesterId: string,
    projectId: string,
    data: { label: string; url: string; type: ProjectLinkType },
  ): Promise<ProjectLink> {
    await this.requireVisible(companyId, requesterId, projectId);

    if ((await this.repository.countLinks(projectId)) >= MAX_LINKS_PER_PROJECT) {
      throw new AppError(409, `A project can have up to ${MAX_LINKS_PER_PROJECT} links`);
    }

    return this.repository.createLink({ ...data, projectId, createdBy: requesterId });
  }

  async updateLink(
    companyId: string,
    requesterId: string,
    projectId: string,
    linkId: string,
    data: Partial<{ label: string; url: string; type: ProjectLinkType }>,
  ): Promise<ProjectLink> {
    if (Object.keys(data).length === 0) {
      throw new AppError(400, "No fields to update");
    }

    await this.requireVisible(companyId, requesterId, projectId);

    const link = await this.repository.updateLink(projectId, linkId, data);

    if (!link) throw new AppError(404, "Link not found");

    return link;
  }

  async deleteLink(
    companyId: string,
    requesterId: string,
    projectId: string,
    linkId: string,
  ): Promise<void> {
    await this.requireVisible(companyId, requesterId, projectId);

    if (!(await this.repository.deleteLink(projectId, linkId))) {
      throw new AppError(404, "Link not found");
    }
  }

  /** 404 (not 403) when the project is private and the person cannot see it. */
  private async requireVisible(
    companyId: string,
    requesterId: string,
    id: string,
  ): Promise<Project> {
    const access = await getProjectAccess(companyId, requesterId);
    const project = await this.repository.findById(companyId, id, access);

    if (!project) throw new AppError(404, "Project not found");

    return project;
  }

  private async assertCustomer(companyId: string, customerId: string) {
    if (!(await this.repository.findCustomer(companyId, customerId))) {
      throw new AppError(400, "Customer not found in this workspace");
    }
  }

  /** Only people of this workspace can be referenced (never a user id from another one). */
  private async assertWorkspaceUser(companyId: string, userId: string) {
    if (!(await this.repository.isOrganizationMember(companyId, userId))) {
      throw new AppError(400, "This user does not belong to this workspace");
    }
  }

  private async assertTeam(companyId: string, teamId: string) {
    if (!(await this.repository.findTeam(companyId, teamId))) {
      throw new AppError(400, "Team not found in this workspace");
    }
  }
}
