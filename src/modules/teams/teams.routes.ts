import { Router } from "express";

import {
  addTeamMembersController,
  createTeamController,
  deleteTeamController,
  getTeamController,
  listTeamCandidatesController,
  listTeamsController,
  removeTeamMemberController,
  updateTeamController,
} from "./teams.controller.js";
import {
  requireActiveOrganization,
  requirePermission,
} from "../../middleware/access.middleware.js";

export const teamsRouter = Router();

teamsRouter.use(requireActiveOrganization);

teamsRouter.get("/", requirePermission("team", "read"), listTeamsController);
teamsRouter.post(
  "/",
  requirePermission("team", "create"),
  createTeamController,
);
teamsRouter.get("/:id", requirePermission("team", "read"), getTeamController);
teamsRouter.patch(
  "/:id",
  requirePermission("team", "update"),
  updateTeamController,
);
teamsRouter.delete(
  "/:id",
  requirePermission("team", "delete"),
  deleteTeamController,
);

// Member management needs "update": changing who is in a team edits the team.
teamsRouter.get(
  "/:id/candidates",
  requirePermission("team", "update"),
  listTeamCandidatesController,
);
teamsRouter.post(
  "/:id/members",
  requirePermission("team", "update"),
  addTeamMembersController,
);
teamsRouter.delete(
  "/:id/members/:userId",
  requirePermission("team", "update"),
  removeTeamMemberController,
);
