import projectsService from "../services/projects.service.js";

export async function listProjects(req, res, next) {
  try {
    const items = await projectsService.listProjects(req.query);
    res.json(items);
  } catch (error) {
    next(error);
  }
}

export async function getProject(req, res, next) {
  try {
    const item = await projectsService.getProject(req.params.id);
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function createProject(req, res, next) {
  try {
    const item = await projectsService.createProject(req.body);
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
}

export async function updateProject(req, res, next) {
  try {
    const item = await projectsService.updateProject(req.params.id, req.body);
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function approveProject(req, res, next) {
  try {
    const item = await projectsService.approveProject(req.params.id);
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function rejectProject(req, res, next) {
  try {
    const { reason, notes } = req.body;
    const item = await projectsService.rejectProject(req.params.id, reason, notes);
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function updateProjectStatus(req, res, next) {
  try {
    const { projectStatus } = req.body;
    const item = await projectsService.updateProjectStatus(req.params.id, projectStatus);
    res.json(item);
  } catch (error) {
    next(error);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const result = await projectsService.deleteProject(req.params.id);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export default {
  listProjects,
  getProject,
  createProject,
  updateProject,
  approveProject,
  rejectProject,
  updateProjectStatus,
  deleteProject,
};
