export interface StrideThreat {
  category: string;
  threat: string;
  mitigation: string;
}

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  category?: string;
  description: string;
  imageUrl?: string | null;
  tags: string[];
  link: string;
  github: string;
  architecture: string;
  strideThreats: StrideThreat[];
  highlights: string[];
  featured?: boolean;
  sortOrder?: number;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  cover_image: string | null;
  published: boolean;
  published_at?: string | null;
  newsletter_sent?: boolean;
  views: number;
  reading_time: number;
  created_at: string;
  updated_at: string;
}

export interface CaptchaChallenge {
  question: string;
  token: string;
  expiresAt: number;
}

export type TestimonialStatus = 'pending' | 'approved' | 'rejected';

export interface PublicTestimonial {
  id: string;
  name: string;
  designation: string | null;
  organisation: string | null;
  collaborationType: string | null;
  message: string;
  rating: number | null;
  imageUrl: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface AdminTestimonial extends PublicTestimonial {
  email: string;
  status: TestimonialStatus;
  consentGiven: boolean;
  updatedAt: string;
}

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  emailNotified: boolean;
  createdAt: string;
}

export interface AdminSubscriber {
  id: string;
  email: string;
  active: boolean;
  confirmed: boolean;
  status: 'confirmed' | 'pending' | 'unsubscribed';
  subscribedAt: string;
  confirmedAt: string | null;
  consentAt: string | null;
  unsubscribedAt: string | null;
  createdAt: string;
}

export interface SubscriberSummary {
  totalSubscribers: number;
  activeSubscribers: number;
  confirmedActive: number;
  pendingConfirmation: number;
  unsubscribed: number;
}

export interface NewsletterCampaign {
  id: string;
  type: 'blog_post' | 'manual' | string;
  title: string;
  subject: string;
  status: 'queued' | 'processing' | 'completed' | 'completed_with_errors' | 'failed' | string;
  blogPostId: string | null;
  blogPost: {
    id: string;
    title: string;
    slug: string;
    category: string;
  } | null;
  totalRecipients: number;
  sentCount: number;
  pendingCount: number;
  failedCount: number;
  progressPercent: number;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface EligibleCampaignPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  newsletterSent: boolean;
  publishedAt: string;
}

export interface NewsletterQueueStats {
  sentLastHour: number;
  hourlyLimit: number;
  remainingHourlyBudget: number;
  pendingInQueue: number;
  batchSize: number;
}

export interface EmailHealthReport {
  ok: boolean;
  provider: 'smtp' | 'resend';
  configured: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  fromEmail: string;
  hourlyLimit: number;
  batchSize: number;
  message: string;
}

export interface CampaignPreview {
  id: string;
  title: string;
  subject: string;
  html: string;
  text: string;
}
