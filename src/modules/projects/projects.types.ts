import type { FilterRule } from "../../shared/filters/filters.js";
import type { ProjectAccess } from "./projects.access.js";

export type ProjectStatus = "active" | "paused" | "cancelled" | "completed";
export type ProjectVisibility = "public" | "private";
export type ProjectPhase = "discovery" | "build" | "maintenance" | "support";
export type ProjectPriority = "low" | "medium" | "high" | "critical";

export type Project = {
  id: string;
  companyId: string;
  customerId: string;
  teamId: string | null;
  projectManagerId: string | null;
  name: string;
  code: string;
  summary: string | null;
  description: string | null;
  visibility: ProjectVisibility;
  status: ProjectStatus;
  phase: ProjectPhase;
  priority: ProjectPriority;
  startDate: string | null;
  targetEndDate: string | null;
  closeDate: string | null;
  budgetAmount: string | null;
  currencyCode: string;
  progressPercent: number;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
};

export type ProjectListItem = Project & {
  customerName: string;
  teamName: string | null;
};

export type ProjectMember = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  addedAt: Date;
};

export type ProjectLinkType =
  | "production"
  | "staging"
  | "repository"
  | "drive"
  | "docs"
  | "design"
  | "other";

export type ProjectLink = {
  id: string;
  projectId: string;
  label: string;
  url: string;
  type: ProjectLinkType;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectDetail = Project & {
  links: ProjectLink[];
  customer: { id: string; name: string; type: string; status: string };
  team: { id: string; name: string } | null;
  members: ProjectMember[];
};

export type MemberCandidate = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
};

export type CreateProjectInput = {
  customerId: string;
  teamId?: string | null;
  projectManagerId?: string | null;
  name: string;
  code: string;
  summary?: string | null;
  description?: string | null;
  visibility?: ProjectVisibility;
  status?: ProjectStatus;
  phase?: ProjectPhase;
  priority?: ProjectPriority;
  startDate?: string | null;
  targetEndDate?: string | null;
  closeDate?: string | null;
  budgetAmount?: string | null;
  currencyCode?: string;
  progressPercent?: number;
};

export type UpdateProjectInput = Partial<CreateProjectInput>;

export type ProjectSortBy =
  | "name"
  | "code"
  | "customerId"
  | "teamId"
  | "status"
  | "phase"
  | "visibility"
  | "priority"
  | "startDate"
  | "targetEndDate"
  | "progressPercent"
  | "createdAt";

export type ListProjectsQuery = {
  page: number;
  perPage: number;
  sortBy: ProjectSortBy;
  sortOrder: "asc" | "desc";
  filters: FilterRule[];
};

export type ListProjectsFilters = ListProjectsQuery & {
  /** Set only by the service from the active Better Auth organization. */
  companyId: string;
  access: ProjectAccess;
};

export type PaginatedResult<T> = {
  data: T[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
  };
};
