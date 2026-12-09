import type { NextFunction, Request, Response } from 'express';
import * as portfolioService from '../services/portfolioService';
import { projectCreateSchema, projectUpdateSchema } from '../validation/schemas';

export async function getProjects(_req: Request, res: Response, next: NextFunction) {
  try {
    const projects = await portfolioService.listPortfolioProjects();
    res.json({ projects });
  } catch (err) {
    next(err);
  }
}

export async function getProjectsAdmin(_req: Request, res: Response, next: NextFunction) {
  try {
    const projects = await portfolioService.listProjectsAdmin();
    res.json({ projects });
  } catch (err) {
    next(err);
  }
}

export async function createProjectAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = projectCreateSchema.parse(req.body);
    const project = await portfolioService.createProjectAdmin(parsed);
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateProjectAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const parsed = projectUpdateSchema.parse(req.body);
    const project = await portfolioService.updateProjectAdmin(id, parsed);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProjectAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const deleted = await portfolioService.deleteProjectAdmin(id);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
