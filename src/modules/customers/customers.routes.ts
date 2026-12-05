import { Router } from "express";

import {
  createCustomerController,
  deleteCustomerController,
  getCustomerController,
  listCustomersController,
  updateCustomerController,
} from "./customers.controller.js";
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
