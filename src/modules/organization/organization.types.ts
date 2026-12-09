export const roleValues = ["user", "manager", "admin", "owner"] as const;

export type RoleName = (typeof roleValues)[number];

export type UpdateMemberRoleInput = {
  memberId: string;
  role: RoleName;
  organizationId: string;
};

export type MemberRole = {
  role: string;
};

export type MemberPermissions = {
  role: string;
  permissions: Record<string, string[]>;
};

export type ListMembersInput = {
  organizationId: string;
  limit?: number;
  offset?: number;
};

export type RemoveMemberInput = {
  memberIdOrEmail: string;
  organizationId: string;
};

export type ListInvitationsInput = {
  organizationId: string;
};

export type ListPeopleInput = {
  organizationId: string;
  search?: string;
  teamId?: string;
  role?: string;
};

export type Person = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  photoUrl: string | null;
  role: string;
  jobTitle: string | null;
  location: string | null;
  skills: string[] | null;
  teams: string[];
};
