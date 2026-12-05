import express, { Router } from "express";

import {
  getProfileController,
  updateProfileController,
  uploadProfilePhotoController,
} from "./profile.controller.js";
import { ALLOWED_IMAGE_TYPES, MAX_AVATAR_BYTES } from "../../lib/uploads.js";

import {
  requireActiveOrganization,
  requirePermission,
  requireSelfOrPermission,
} from "../../middleware/access.middleware.js";

export const profileRouter = Router();

profileRouter.use(requireActiveOrganization);

profileRouter.get(
  "/:userId",
  requirePermission("profile", "read"),
  getProfileController,
);

profileRouter.patch(
  "/:userId",
  requireSelfOrPermission(
    (request) => String(request.params.userId),
    "profile",
    "update",
  ),
  updateProfileController,
);
// The photo is sent as the raw request body (Content-Type: image/png, ...).
profileRouter.put(
  "/:userId/photo",
  requireSelfOrPermission(
    (request) => String(request.params.userId),
    "profile",
    "update",
  ),
  express.raw({ type: ALLOWED_IMAGE_TYPES, limit: MAX_AVATAR_BYTES }),
  uploadProfilePhotoController,
);
