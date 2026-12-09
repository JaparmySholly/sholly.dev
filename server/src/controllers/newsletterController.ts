import type { NextFunction, Request, Response } from 'express';
import * as newsletterService from '../services/newsletterService';
import { verifyEmailTransport } from '../services/emailService';
import {
  confirmSubscriptionSchema,
  manualCampaignSchema,
  newsletterSendSchema,
  subscribeSchema,
  subscriberAdminUpdateSchema,
  testCampaignEmailSchema,
  unsubscribeSchema,
} from '../validation/schemas';

export async function subscribe(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = subscribeSchema.parse(req.body);
    const result = await newsletterService.subscribeEmail(email);
    res.status(result.status === 'pending_confirmation' ? 201 : 200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function confirmSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const tokenRaw = req.method === 'GET' ? req.query.token : req.body?.token || req.query.token;
    const { token } = confirmSubscriptionSchema.parse({ token: String(tokenRaw || '') });
    const result = await newsletterService.confirmSubscriptionByToken(token);
    res.status(result.success ? 200 : result.code === 'expired' ? 410 : 400).json(result);
  } catch (err) {
    next(err);
  }
}

export async function unsubscribe(req: Request, res: Response, next: NextFunction) {
  try {
    const tokenRaw =
      req.method === 'GET' ? req.query.token : req.body?.token || req.query.token;
    const idRaw = req.method === 'GET' ? req.query.id : req.body?.id || req.query.id;

    const parsed = unsubscribeSchema.parse({
      token: tokenRaw ? String(tokenRaw) : undefined,
      id: idRaw ? String(idRaw) : undefined,
    });
    const result = await newsletterService.unsubscribeByIdentifier(parsed);
    res.status(result.success ? 200 : 404).json(result);
  } catch (err) {
    next(err);
  }
}

export async function sendNewsletter(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = newsletterSendSchema.parse(req.body);
    const id = parsed.record?.id || parsed.id;
    const slug = parsed.record?.slug || parsed.slug;

    if (!id && !slug) {
      res.status(400).json({ error: 'Either post id or slug is required.' });
      return;
    }

    const result = await newsletterService.dispatchNewsletterForPost({
      id,
      slug,
      retryFailed: Boolean(parsed.retryFailed),
    });
    if (!result.success) {
      res.status(404).json(result);
      return;
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function processQueueCron(req: Request, res: Response, next: NextFunction) {
  try {
    const maxBatchRaw = Number(req.body?.maxBatch || req.query.maxBatch);
    const maxBatch =
      Number.isFinite(maxBatchRaw) && maxBatchRaw > 0 ? Math.min(50, maxBatchRaw) : undefined;
    const result = await newsletterService.processNewsletterQueue({ maxBatch });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getSubscribersAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;
    const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      statusRaw === 'all' ||
      statusRaw === 'confirmed' ||
      statusRaw === 'pending' ||
      statusRaw === 'unsubscribed'
        ? statusRaw
        : undefined;
    const active =
      req.query.active === 'true' || req.query.active === 'false'
        ? (req.query.active as 'true' | 'false')
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const data = await newsletterService.listSubscribersAdmin({
      page,
      limit,
      status,
      active,
      search,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function patchSubscriberAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const { active } = subscriberAdminUpdateSchema.parse(req.body);
    const subscriber = await newsletterService.updateSubscriberStatusAdmin(id, active);
    if (!subscriber) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    res.json({ subscriber });
  } catch (err) {
    next(err);
  }
}

export async function removeSubscriberAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const deleted = await newsletterService.deleteSubscriberAdmin(id);
    if (!deleted) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getCampaignsAdmin(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await newsletterService.listNewsletterCampaignsAdmin();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function createManualCampaignAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = manualCampaignSchema.parse(req.body);
    const result = await newsletterService.createManualCampaign({
      title: parsed.title,
      subject: parsed.subject,
      previewText: parsed.previewText,
      bodyText: parsed.bodyText,
      ctaLabel: parsed.ctaLabel || undefined,
      ctaUrl: parsed.ctaUrl || undefined,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function previewCampaignAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const campaignId = String(req.params.campaignId || '').trim();
    const preview = await newsletterService.previewCampaign(campaignId);
    if (!preview) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json({ preview });
  } catch (err) {
    next(err);
  }
}

export async function sendTestCampaignAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const campaignId = String(req.params.campaignId || '').trim();
    const { email } = testCampaignEmailSchema.parse(req.body);
    const result = await newsletterService.sendTestCampaignEmail(campaignId, email);
    res.status(result.sent ? 200 : 400).json(result);
  } catch (err) {
    next(err);
  }
}

export async function retryCampaignAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const campaignId = String(req.params.campaignId || '').trim();
    const retryRes = await newsletterService.retryFailedCampaignDeliveries(campaignId);
    if (!retryRes.found) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const queueRes =
      retryRes.resetCount > 0
        ? await newsletterService.processNewsletterQueue({ campaignId })
        : null;
    res.json({
      success: true,
      resetCount: retryRes.resetCount,
      queue: queueRes,
    });
  } catch (err) {
    next(err);
  }
}

export async function processQueueAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const campaignId =
      typeof req.body?.campaignId === 'string' && req.body.campaignId.trim()
        ? req.body.campaignId.trim()
        : undefined;
    const result = await newsletterService.processNewsletterQueue({ campaignId });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getEmailHealthAdmin(_req: Request, res: Response, next: NextFunction) {
  try {
    const health = await verifyEmailTransport();
    res.json({ health });
  } catch (err) {
    next(err);
  }
}

export async function triggerCampaignAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const postId = String(req.params.postId || '').trim();
    const retryFailed = Boolean(req.body?.retryFailed);
    const result = await newsletterService.dispatchNewsletterForPost({ id: postId, retryFailed });
    if (!result.success) {
      res.status(404).json(result);
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
}
