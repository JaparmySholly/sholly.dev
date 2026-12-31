import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  getCelebrationEntryCount,
  NEW_YEAR_2027_CAMPAIGN,
  recordCelebrationEntry,
} from '../services/celebrationService';

// Accept only anonymous client-generated tokens (UUIDs or 16-128 char alphanumeric/hyphen/underscore)
export const celebrationEntrySchema = z
  .object({
    visitorId: z
      .string()
      .trim()
      .min(16, 'Invalid visitor identifier')
      .max(128, 'Invalid visitor identifier')
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid visitor identifier format'),
  })
  .strict();

export async function getNewYear2027Count(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await getCelebrationEntryCount(NEW_YEAR_2027_CAMPAIGN);
    res.setHeader('Cache-Control', 'no-store');
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

export async function postNewYear2027Entry(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = celebrationEntrySchema.safeParse({
      visitorId: req.body?.visitorId,
    });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'A valid anonymous visitor identifier is required.',
      });
    }

    const result = await recordCelebrationEntry(
      parsed.data.visitorId,
      NEW_YEAR_2027_CAMPAIGN
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.counted ? 201 : 200).json(result);
  } catch (err) {
    return next(err);
  }
}
