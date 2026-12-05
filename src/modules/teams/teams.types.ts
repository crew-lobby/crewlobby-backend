export type Team = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TeamListItem = Team & {
  memberCount: number;
  projectCount: number;
};

export type TeamMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  jobTitle: string | null;
};

export type TeamProject = {
  id: string;
  name: string;
  code: string;
  status: string;
};

export type TeamDetail = Team & {
  members: TeamMember[];
  projects: TeamProject[];
};

export type MemberCandidate = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
};

export type CreateTeamInput = {
  name: string;
  description?: string | null;
  memberIds?: string[];
};

export type UpdateTeamInput = {
  name?: string;
  description?: string | null;
};

export type TeamSortBy = "name" | "createdAt" | "memberCount" | "projectCount";

export type PaginatedResult<T> = {
  data: T[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
  };
};
