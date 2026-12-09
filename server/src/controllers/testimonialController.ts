import type { NextFunction, Request, Response } from 'express';
import type { TestimonialStatus } from '@prisma/client';
import * as testimonialService from '../services/testimonialService';
import {
  testimonialAdminUpdateSchema,
  testimonialStatusSchema,
  testimonialSubmitSchema,
} from '../validation/schemas';

export async function getPublicTestimonials(_req: Request, res: Response, next: NextFunction) {
  try {
    const testimonials = await testimonialService.listApprovedTestimonials();
    res.json({ testimonials });
  } catch (err) {
    next(err);
  }
}

export async function postTestimonial(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = testimonialSubmitSchema.parse(req.body);
    const result = await testimonialService.submitTestimonial({
      ...parsed,
      ip: req.ip,
    });
    res.status(result.statusCode).json({
      success: result.success,
      message: result.message,
      ...(result.id ? { id: result.id } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllTestimonialsAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const validStatus =
      rawStatus === 'pending' || rawStatus === 'approved' || rawStatus === 'rejected'
        ? (rawStatus as TestimonialStatus)
        : undefined;

    const testimonials = await testimonialService.listAllTestimonialsAdmin(validStatus);
    res.json({ testimonials });
  } catch (err) {
    next(err);
  }
}

export async function patchTestimonialStatusAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = String(req.params.id || '').trim();
    const { status } = testimonialStatusSchema.parse(req.body);
    const testimonial = await testimonialService.updateTestimonialStatusAdmin(id, status);
    if (!testimonial) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    res.json({ testimonial });
  } catch (err) {
    next(err);
  }
}

export async function putTestimonialAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const parsed = testimonialAdminUpdateSchema.parse(req.body);
    const testimonial = await testimonialService.updateTestimonialAdmin(id, parsed);
    if (!testimonial) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    res.json({ testimonial });
  } catch (err) {
    next(err);
  }
}

export async function deleteTestimonialAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const deleted = await testimonialService.deleteTestimonialAdmin(id);
    if (!deleted) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
