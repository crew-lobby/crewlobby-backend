/**
 * Roles a person can have on a project.
 *
 * This list is the single source of truth: the API validates against it and the
 * frontend reads it from GET /projects/roles. Add a role here and it exists
 * everywhere; there is no database enum, so no migration is needed.
 */
export const PROJECT_ROLES = [
  { value: "contributor", label: "Contributor" },
  { value: "project_manager", label: "Project manager" },
  { value: "technical_architect", label: "Technical architect" },
  { value: "sales", label: "Sales" },
  { value: "qa", label: "QA" },
  { value: "designer", label: "Designer" },
  { value: "other", label: "Other" },
] as const;

export const projectRoleValues = PROJECT_ROLES.map((role) => role.value);

export const DEFAULT_PROJECT_ROLE = "contributor";
