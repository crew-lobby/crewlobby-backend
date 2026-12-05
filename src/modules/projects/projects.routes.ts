import { Router } from "express";

import {
  addProjectMemberController,
  createProjectController,
  createProjectLinkController,
  deleteProjectLinkController,
  updateProjectLinkController,
  deleteProjectController,
  getProjectController,
  listProjectMemberCandidatesController,
  listProjectRolesController,
  listProjectsController,
  removeProjectMemberController,
  updateProjectController,
  updateProjectMemberController,
} from "./projects.controller.js";
import {
  requireActiveOrganization,
  requirePermission,
} from "../../middleware/access.middleware.js";

export const projectsRouter = Router();

projectsRouter.use(requireActiveOrganization);

projectsRouter.get(
  "/",
  requirePermission("project", "list"),
  listProjectsController,
);
projectsRouter.post(
  "/",
  requirePermission("project", "create"),
  createProjectController,
);

// Must come before "/:id", or "roles" would be read as a project id.
projectsRouter.get(
  "/roles",
  requirePermission("project", "list"),
  listProjectRolesController,
);

projectsRouter.get(
  "/:id",
  requirePermission("project", "list"),
  getProjectController,
);
projectsRouter.patch(
  "/:id",
  requirePermission("project", "update"),
  updateProjectController,
);
projectsRouter.delete(
  "/:id",
  requirePermission("project", "delete"),
  deleteProjectController,
);

// Managing who is on a project edits the project, so it needs "update".
projectsRouter.get(
  "/:id/member-candidates",
  requirePermission("project", "update"),
  listProjectMemberCandidatesController,
);
projectsRouter.post(
  "/:id/members",
  requirePermission("project", "update"),
  addProjectMemberController,
);
projectsRouter.patch(
  "/:id/members/:userId",
  requirePermission("project", "update"),
  updateProjectMemberController,
);
projectsRouter.delete(
  "/:id/members/:userId",
  requirePermission("project", "update"),
  removeProjectMemberController,
);

// Links are part of the project, so editing them needs "update".
projectsRouter.post(
  "/:id/links",
  requirePermission("project", "update"),
  createProjectLinkController,
);
projectsRouter.patch(
  "/:id/links/:linkId",
  requirePermission("project", "update"),
  updateProjectLinkController,
);
projectsRouter.delete(
  "/:id/links/:linkId",
  requirePermission("project", "update"),
  deleteProjectLinkController,
);
