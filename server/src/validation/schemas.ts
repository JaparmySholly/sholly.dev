import { z } from 'zod';

export const subscribeSchema = z.object({
  email: z.string().trim().min(3, 'Email address is required').max(255).email('Please enter a valid email address'),
});

export const unsubscribeSchema = z
  .object({
    token: z.string().trim().min(16).max(128).optional(),
    id: z.string().trim().min(8).max(64).optional(),
  })
  .refine((data) => Boolean(data.token || data.id), {
    message: 'Valid subscription token or identifier is required',
  });

export const confirmSubscriptionSchema = z.object({
  token: z.string().trim().min(16, 'Valid confirmation token is required').max(128),
});

export const manualCampaignSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(255),
  subject: z.string().trim().min(3, 'Subject is required').max(255),
  previewText: z.string().trim().max(500).optional(),
  bodyText: z.string().trim().min(10, 'Message body must be at least 10 characters').max(20000),
  ctaLabel: z.string().trim().max(80).optional().or(z.literal('')),
  ctaUrl: z.string().trim().url('CTA URL must be a valid https:// URL').max(512).optional().or(z.literal('')),
});

export const testCampaignEmailSchema = z.object({
  email: z.string().trim().email('Valid test email address is required').max(255),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address').max(255),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  captchaToken: z.string().trim().min(10, 'Security verification token is required'),
  captchaAnswer: z.union([z.string().trim().min(1), z.number()]),
});

export const blogCreateSchema = z.object({
  title: z.string().trim().min(3).max(255),
  slug: z.string().trim().min(3).max(255).optional(),
  excerpt: z.string().trim().min(10).max(1000),
  content: z.string().trim().min(20),
  category: z.string().trim().min(2).max(100).default('General'),
  coverImage: z
    .string()
    .trim()
    .max(1024)
    .refine(
      (val) => val.startsWith('/uploads/') || /^https?:\/\//i.test(val),
      'Cover image must be a valid uploaded path or http(s) URL'
    )
    .nullable()
    .optional(),
  published: z.boolean().default(false),
});

export const blogUpdateSchema = blogCreateSchema.partial();

export const newsletterSendSchema = z.object({
  id: z.string().trim().optional(),
  slug: z.string().trim().optional(),
  retryFailed: z.boolean().optional(),
  record: z
    .object({
      id: z.string().optional(),
      slug: z.string().optional(),
    })
    .optional(),
});

export const COLLABORATION_TYPES = [
  'Academic Support',
  'Software Development',
  'Web Application Development',
  'Business Solutions',
  'Other',
] as const;

export const testimonialSubmitSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address').max(255),
  designation: z.string().trim().max(150).optional().or(z.literal('')),
  organisation: z.string().trim().max(180).optional().or(z.literal('')),
  collaborationType: z.enum(COLLABORATION_TYPES).optional().or(z.literal('')),
  message: z.string().trim().min(15, 'Testimonial must be at least 15 characters').max(2000),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  imageData: z.string().max(1_600_000).nullable().optional(),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to publish your testimonial and name.' }),
  }),
  captchaToken: z.string().trim().min(10, 'Security verification is required'),
  captchaAnswer: z.union([z.string().trim().min(1), z.number()]),
  website: z.string().max(0, 'Spam check failed').optional().or(z.literal('')),
});

export const testimonialStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
});

export const testimonialAdminUpdateSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  designation: z.string().trim().max(150).nullable().optional(),
  organisation: z.string().trim().max(180).nullable().optional(),
  collaborationType: z.string().trim().max(100).nullable().optional(),
  message: z.string().trim().min(15).max(2000).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  imageUrl: z.string().trim().max(1024).nullable().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(256),
});

export const strideThreatSchema = z.object({
  category: z.string().trim().min(2).max(80),
  threat: z.string().trim().min(5).max(600),
  mitigation: z.string().trim().min(5).max(600),
});

export const projectCreateSchema = z.object({
  title: z.string().trim().min(3).max(255),
  slug: z.string().trim().min(3).max(150).optional(),
  category: z.string().trim().min(2).max(100).default('Cybersecurity'),
  description: z.string().trim().min(10).max(2000),
  imageUrl: z.string().trim().url().max(1024).nullable().optional().or(z.literal('')),
  tags: z.array(z.string().trim().min(1).max(50)).min(1).max(15),
  link: z.string().trim().url().max(512),
  github: z.string().trim().url().max(512),
  architecture: z.string().trim().min(10).max(4000),
  strideThreats: z.array(strideThreatSchema).default([]),
  highlights: z.array(z.string().trim().min(3).max(400)).default([]),
  featured: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const projectUpdateSchema = projectCreateSchema.partial();

export const subscriberAdminUpdateSchema = z.object({
  active: z.boolean(),
});
