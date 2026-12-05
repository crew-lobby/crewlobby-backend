import type { RequestHandler } from "express";

import {
  addTeamMembersSchema,
  candidatesQuerySchema,
  createTeamSchema,
  listTeamsQuerySchema,
  teamIdParamSchema,
  teamMemberParamSchema,
  updateTeamSchema,
} from "./teams.schemas.js";
import { TeamsService } from "./teams.service.js";

const teamsService = new TeamsService();

export const createTeamController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const payload = createTeamSchema.parse(request.body);
    const team = await teamsService.create(
      response.locals.auth.organizationId,
      payload,
    );

    return response.status(201).json(team);
  } catch (error) {
    return next(error);
  }
};

export const listTeamsController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const query = listTeamsQuerySchema.parse(request.query);
    const result = await teamsService.list(
      response.locals.auth.organizationId,
      response.locals.auth.user.id,
      query,
    );

    return response.json(result);
  } catch (error) {
    return next(error);
  }
};

export const getTeamController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = teamIdParamSchema.parse(request.params);
    const team = await teamsService.getById(
      response.locals.auth.organizationId,
      id,
      response.locals.auth.user.id,
    );

    return response.json(team);
  } catch (error) {
    return next(error);
  }
};

export const updateTeamController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = teamIdParamSchema.parse(request.params);
    const payload = updateTeamSchema.parse(request.body);
    const team = await teamsService.update(
      response.locals.auth.organizationId,
      id,
      payload,
    );

    return response.json(team);
  } catch (error) {
    return next(error);
  }
};

export const deleteTeamController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = teamIdParamSchema.parse(request.params);
    await teamsService.delete(response.locals.auth.organizationId, id);

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const addTeamMembersController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = teamIdParamSchema.parse(request.params);
    const { userIds } = addTeamMembersSchema.parse(request.body);
    const team = await teamsService.addMembers(
      response.locals.auth.organizationId,
      id,
      userIds,
      response.locals.auth.user.id,
    );

    return response.status(201).json(team);
  } catch (error) {
    return next(error);
  }
};

export const removeTeamMemberController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id, userId } = teamMemberParamSchema.parse(request.params);
    await teamsService.removeMember(
      response.locals.auth.organizationId,
      id,
      userId,
    );

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const listTeamCandidatesController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = teamIdParamSchema.parse(request.params);
    const { search, limit } = candidatesQuerySchema.parse(request.query);
    const candidates = await teamsService.listCandidates(
      response.locals.auth.organizationId,
      id,
      search,
      limit,
    );

    return response.json({ data: candidates });
  } catch (error) {
    return next(error);
  }
};
