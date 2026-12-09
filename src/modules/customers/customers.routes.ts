import express, { Router } from "express";

import {
  createCustomerController,
  deleteCustomerController,
  getCustomerController,
  listCustomersController,
  updateCustomerController,
  uploadCustomerLogoController,
} from "./customers.controller.js";
import { ALLOWED_IMAGE_TYPES, MAX_AVATAR_BYTES } from "../../lib/uploads.js";
import {
  requireActiveOrganization,
  requirePermission,
} from "../../middleware/access.middleware.js";

export const customersRouter = Router();

customersRouter.use(requireActiveOrganization);

customersRouter.get(
  "/",
  requirePermission("customer", "read"),
  listCustomersController,
);
customersRouter.post(
  "/",
  requirePermission("customer", "create"),
  createCustomerController,
);
customersRouter.get(
  "/:id",
  requirePermission("customer", "read"),
  getCustomerController,
);
customersRouter.patch(
  "/:id",
  requirePermission("customer", "update"),
  updateCustomerController,
);
customersRouter.delete(
  "/:id",
  requirePermission("customer", "delete"),
  deleteCustomerController,
);

// The logo is sent as the raw request body (Content-Type: image/png, ...).
customersRouter.put(
  "/:id/logo",
  requirePermission("customer", "update"),
  express.raw({ type: ALLOWED_IMAGE_TYPES, limit: MAX_AVATAR_BYTES }),
  uploadCustomerLogoController,
);
