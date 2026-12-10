import type { NextFunction, Request, Response } from 'express';
import { createCaptchaChallenge } from '../utils/captcha';
import {
  deleteContactMessageAdmin,
  listContactMessagesAdmin,
  submitContactMessage,
} from '../services/contactService';
import { contactSchema } from '../validation/schemas';

export function getCaptcha(_req: Request, res: Response) {
  const challenge = createCaptchaChallenge();
  res.json(challenge);
}

export async function postContact(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = contactSchema.parse(req.body);
    const result = await submitContactMessage({
      ...parsed,
      ip: req.ip,
    });
    res.status(result.statusCode).json({
      success: result.success,
      saved: result.saved,
      emailNotified: result.emailNotified,
      message: result.message,
    });
  } catch (err) {
    next(err);
  }
}

export async function getContactMessagesAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const data = await listContactMessagesAdmin({ page, limit, search });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function removeContactMessageAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const deleted = await deleteContactMessageAdmin(id);
    if (!deleted) {
      res.status(404).json({ error: 'Contact message not found.' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
