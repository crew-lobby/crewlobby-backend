import type { RequestHandler } from "express";

import {
  createCustomerSchema,
  customerIdParamSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from "./customers.schemas.js";
import { CustomersService } from "./customers.service.js";

const customersService = new CustomersService();

export const createCustomerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const payload = createCustomerSchema.parse(request.body);
    const customer = await customersService.create(
      response.locals.auth.organizationId,
      payload,
    );

    return response.status(201).json(customer);
  } catch (error) {
    return next(error);
  }
};

export const listCustomersController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const query = listCustomersQuerySchema.parse(request.query);
    const result = await customersService.list(
      response.locals.auth.organizationId,
      query,
    );

    return response.json(result);
  } catch (error) {
    return next(error);
  }
};

export const getCustomerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = customerIdParamSchema.parse(request.params);
    const customer = await customersService.getById(
      response.locals.auth.organizationId,
      id,
    );

    return response.json(customer);
  } catch (error) {
    return next(error);
  }
};

export const updateCustomerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = customerIdParamSchema.parse(request.params);
    const payload = updateCustomerSchema.parse(request.body);
    const customer = await customersService.update(
      response.locals.auth.organizationId,
      id,
      payload,
    );

    return response.json(customer);
  } catch (error) {
    return next(error);
  }
};

export const deleteCustomerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = customerIdParamSchema.parse(request.params);
    await customersService.delete(response.locals.auth.organizationId, id);

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const uploadCustomerLogoController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = customerIdParamSchema.parse(request.params);
    const customer = await customersService.uploadLogo(
      response.locals.auth.organizationId,
      id,
      request.body,
    );

    return response.json(customer);
  } catch (error) {
    return next(error);
  }
};
