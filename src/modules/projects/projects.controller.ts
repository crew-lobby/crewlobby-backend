import type { RequestHandler } from "express";

import {
  addProjectMemberSchema,
  createProjectLinkSchema,
  createProjectSchema,
  listProjectsQuerySchema,
  memberCandidatesQuerySchema,
  projectIdParamSchema,
  projectLinkParamSchema,
  projectMemberParamSchema,
  updateProjectLinkSchema,
  updateProjectMemberSchema,
  updateProjectSchema,
} from "./projects.schemas.js";
import { ProjectsService } from "./projects.service.js";

const projectsService = new ProjectsService();

// Every handler reads the workspace and the requester from the session, never
// from the request body.
const auth = (response: Parameters<RequestHandler>[1]) => ({
  organizationId: response.locals.auth.organizationId as string,
  userId: response.locals.auth.user.id as string,
});

export const createProjectController: RequestHandler = async (request, response, next) => {
  try {
    const payload = createProjectSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const project = await projectsService.create(organizationId, userId, payload);

    return response.status(201).json(project);
  } catch (error) {
    return next(error);
  }
};

export const listProjectsController: RequestHandler = async (request, response, next) => {
  try {
    const query = listProjectsQuerySchema.parse(request.query);
    const { organizationId, userId } = auth(response);
    const result = await projectsService.list(organizationId, userId, query);

    return response.json(result);
  } catch (error) {
    return next(error);
  }
};

export const getProjectController: RequestHandler = async (request, response, next) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const { organizationId, userId } = auth(response);
    const project = await projectsService.getDetail(organizationId, userId, id);

    return response.json(project);
  } catch (error) {
    return next(error);
  }
};

export const updateProjectController: RequestHandler = async (request, response, next) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const payload = updateProjectSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const project = await projectsService.update(organizationId, userId, id, payload);

    return response.json(project);
  } catch (error) {
    return next(error);
  }
};

export const deleteProjectController: RequestHandler = async (request, response, next) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const { organizationId, userId } = auth(response);
    await projectsService.delete(organizationId, userId, id);

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const listProjectRolesController: RequestHandler = (_request, response) => {
  return response.json({ data: projectsService.getRoles() });
};

export const addProjectMemberController: RequestHandler = async (request, response, next) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const { userId: memberId, role } = addProjectMemberSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const members = await projectsService.addMember(organizationId, userId, id, memberId, role);

    return response.status(201).json({ data: members });
  } catch (error) {
    return next(error);
  }
};

export const updateProjectMemberController: RequestHandler = async (request, response, next) => {
  try {
    const { id, userId: memberId } = projectMemberParamSchema.parse(request.params);
    const { role } = updateProjectMemberSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const members = await projectsService.updateMemberRole(organizationId, userId, id, memberId, role);

    return response.json({ data: members });
  } catch (error) {
    return next(error);
  }
};

export const removeProjectMemberController: RequestHandler = async (request, response, next) => {
  try {
    const { id, userId: memberId } = projectMemberParamSchema.parse(request.params);
    const { organizationId, userId } = auth(response);
    await projectsService.removeMember(organizationId, userId, id, memberId);

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const listProjectMemberCandidatesController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const { search, limit } = memberCandidatesQuerySchema.parse(request.query);
    const { organizationId, userId } = auth(response);
    const candidates = await projectsService.listCandidates(organizationId, userId, id, search, limit);

    return response.json({ data: candidates });
  } catch (error) {
    return next(error);
  }
};

export const createProjectLinkController: RequestHandler = async (request, response, next) => {
  try {
    const { id } = projectIdParamSchema.parse(request.params);
    const payload = createProjectLinkSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const link = await projectsService.createLink(organizationId, userId, id, payload);

    return response.status(201).json(link);
  } catch (error) {
    return next(error);
  }
};

export const updateProjectLinkController: RequestHandler = async (request, response, next) => {
  try {
    const { id, linkId } = projectLinkParamSchema.parse(request.params);
    const payload = updateProjectLinkSchema.parse(request.body);
    const { organizationId, userId } = auth(response);
    const link = await projectsService.updateLink(organizationId, userId, id, linkId, payload);

    return response.json(link);
  } catch (error) {
    return next(error);
  }
};

export const deleteProjectLinkController: RequestHandler = async (request, response, next) => {
  try {
    const { id, linkId } = projectLinkParamSchema.parse(request.params);
    const { organizationId, userId } = auth(response);
    await projectsService.deleteLink(organizationId, userId, id, linkId);

    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
};
