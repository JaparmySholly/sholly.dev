import type {
  AdminContactMessage,
  AdminSubscriber,
  AdminTestimonial,
  BlogPost,
  CampaignPreview,
  CaptchaChallenge,
  EligibleCampaignPost,
  EmailHealthReport,
  NewsletterCampaign,
  NewsletterQueueStats,
  ProjectItem,
  PublicTestimonial,
  SubscriberSummary,
  TestimonialStatus,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function resolveAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  // Route /uploads/* through /api/uploads/* so Namecheap Passenger (/api mount) and Vite dev proxy both serve persistent UPLOAD_DIR reliably
  const routed = normalized.startsWith('/uploads/') ? `/api${normalized}` : normalized;
  return `${API_BASE}${routed}`;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: init?.credentials ?? 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || data?.message || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export async function fetchProjects(): Promise<ProjectItem[]> {
  const data = await apiFetch<{ projects: ProjectItem[] }>('/api/portfolio/projects');
  return data.projects || [];
}

export async function fetchPublishedPosts(params?: {
  category?: string;
  search?: string;
  limit?: number;
}): Promise<BlogPost[]> {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.search) qs.set('search', params.search);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiFetch<{ posts: BlogPost[] }>(`/api/blog${query}`);
  return data.posts || [];
}

export async function fetchBlogCategories(): Promise<string[]> {
  const data = await apiFetch<{ categories: string[] }>('/api/blog/categories');
  return data.categories || [];
}

export async function fetchBlogPostBySlug(
  slug: string
): Promise<{ post: BlogPost; related: BlogPost[] }> {
  return apiFetch<{ post: BlogPost; related: BlogPost[] }>(
    `/api/blog/${encodeURIComponent(slug)}`
  );
}

export async function incrementBlogPostViews(slug: string): Promise<number | null> {
  try {
    const data = await apiFetch<{ views: number }>(
      `/api/blog/${encodeURIComponent(slug)}/view`,
      { method: 'POST' }
    );
    return data.views;
  } catch {
    return null;
  }
}

export async function subscribeNewsletter(email: string): Promise<{
  status: 'pending_confirmation' | 'subscribed' | 'active' | 'reactivated';
  message: string;
}> {
  return apiFetch('/api/newsletter/subscribe', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function confirmNewsletterSubscription(token: string): Promise<{
  success: boolean;
  code: 'confirmed' | 'invalid' | 'expired';
  message: string;
}> {
  return apiFetch('/api/newsletter/confirm', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function unsubscribeNewsletter(
  identifier: string | { token?: string; id?: string }
): Promise<{
  success: boolean;
  message: string;
}> {
  const payload = typeof identifier === 'string' ? { id: identifier } : identifier;
  return apiFetch('/api/newsletter/unsubscribe', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchCaptcha(): Promise<CaptchaChallenge> {
  return apiFetch<CaptchaChallenge>('/api/contact/captcha');
}

export async function submitContact(payload: {
  name: string;
  email: string;
  message: string;
  captchaToken: string;
  captchaAnswer: string;
}): Promise<{
  success: boolean;
  saved?: boolean;
  emailNotified?: boolean;
  message: string;
}> {
  return apiFetch('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

function csrfHeaders(csrfToken?: string): Record<string, string> {
  return csrfToken ? { 'x-csrf-token': csrfToken } : {};
}

export interface AdminSessionInfo {
  authenticated: boolean;
  email: string;
  csrfToken: string;
  expiresAt: number;
}

export async function adminLogin(email: string, password: string): Promise<AdminSessionInfo> {
  return apiFetch('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
}

export async function adminCheckSession(): Promise<AdminSessionInfo> {
  return apiFetch('/api/admin/session', {
    credentials: 'include',
  });
}

export async function adminLogout(csrfToken: string): Promise<void> {
  await apiFetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

export async function adminExchangeShollyBridge(
  csrfToken: string
): Promise<{ exchangeCode: string; expiresIn: number }> {
  return apiFetch('/api/admin/sholly-bridge/exchange', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

// Protected admin blog endpoints (authenticated via HttpOnly session cookie + CSRF token)
export async function adminFetchAllPosts(): Promise<BlogPost[]> {
  const data = await apiFetch<{ posts: BlogPost[] }>('/api/blog/admin/all', {
    credentials: 'include',
  });
  return data.posts || [];
}

export async function adminCreatePost(
  csrfToken: string,
  payload: {
    title: string;
    excerpt: string;
    content: string;
    category: string;
    coverImage?: string | null;
    published: boolean;
  }
): Promise<BlogPost> {
  const data = await apiFetch<{ post: BlogPost }>('/api/blog', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify(payload),
  });
  return data.post;
}

export async function adminUpdatePost(
  csrfToken: string,
  id: string,
  payload: Partial<{
    title: string;
    excerpt: string;
    content: string;
    category: string;
    coverImage: string | null;
    published: boolean;
  }>
): Promise<BlogPost> {
  const data = await apiFetch<{ post: BlogPost }>(`/api/blog/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify(payload),
  });
  return data.post;
}

export async function adminDeletePost(csrfToken: string, id: string): Promise<void> {
  await apiFetch(`/api/blog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

export async function adminUploadBlogImage(
  csrfToken: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; filename: string; size: number; mimeType: string }> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Unsupported file type. Please choose a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image exceeds the 5 MB size limit.');
  }

  const imageData = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/blog/admin/upload-image`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (csrfToken) xhr.setRequestHeader('x-csrf-token', csrfToken);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading image.'));
    xhr.send(JSON.stringify({ imageData }));
  });
}

// Protected admin projects CRUD
export async function adminFetchProjects(): Promise<ProjectItem[]> {
  const data = await apiFetch<{ projects: ProjectItem[] }>('/api/portfolio/admin/projects', {
    credentials: 'include',
  });
  return data.projects || [];
}

export async function adminCreateProject(
  csrfToken: string,
  payload: {
    title: string;
    category: string;
    description: string;
    imageUrl?: string | null;
    tags: string[];
    link: string;
    github: string;
    architecture: string;
    highlights: string[];
    featured?: boolean;
    sortOrder?: number;
  }
): Promise<ProjectItem> {
  const data = await apiFetch<{ project: ProjectItem }>('/api/portfolio/admin/projects', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify(payload),
  });
  return data.project;
}

export async function adminUpdateProject(
  csrfToken: string,
  id: string,
  payload: Partial<{
    title: string;
    category: string;
    description: string;
    imageUrl: string | null;
    tags: string[];
    link: string;
    github: string;
    architecture: string;
    highlights: string[];
    featured: boolean;
    sortOrder: number;
  }>
): Promise<ProjectItem> {
  const data = await apiFetch<{ project: ProjectItem }>(
    `/api/portfolio/admin/projects/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: csrfHeaders(csrfToken),
      body: JSON.stringify(payload),
    }
  );
  return data.project;
}

export async function adminDeleteProject(csrfToken: string, id: string): Promise<void> {
  await apiFetch(`/api/portfolio/admin/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

// Protected admin contact messages
export async function adminFetchContactMessages(
  search?: string
): Promise<{ messages: AdminContactMessage[]; pagination: { total: number } }> {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return apiFetch(`/api/contact/admin/messages${qs}`, {
    credentials: 'include',
  });
}

export async function adminDeleteContactMessage(csrfToken: string, id: string): Promise<void> {
  await apiFetch(`/api/contact/admin/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

// Protected admin newsletter subscribers & campaigns
export async function adminFetchSubscribers(params?: {
  status?: 'all' | 'confirmed' | 'pending' | 'unsubscribed';
  active?: 'true' | 'false';
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{
  subscribers: AdminSubscriber[];
  summary: SubscriberSummary;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.active) qs.set('active', params.active);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch(`/api/newsletter/admin/subscribers${q}`, {
    credentials: 'include',
  });
}

export async function adminToggleSubscriber(
  csrfToken: string,
  id: string,
  active: boolean
): Promise<AdminSubscriber> {
  const data = await apiFetch<{ subscriber: AdminSubscriber }>(
    `/api/newsletter/admin/subscribers/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: csrfHeaders(csrfToken),
      body: JSON.stringify({ active }),
    }
  );
  return data.subscriber;
}

export async function adminDeleteSubscriber(csrfToken: string, id: string): Promise<void> {
  await apiFetch(`/api/newsletter/admin/subscribers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

export async function adminFetchCampaigns(): Promise<{
  campaigns: NewsletterCampaign[];
  eligiblePosts: EligibleCampaignPost[];
  queueStats: NewsletterQueueStats;
}> {
  return apiFetch('/api/newsletter/admin/campaigns', { credentials: 'include' });
}

export async function adminCreateManualCampaign(
  csrfToken: string,
  payload: {
    title: string;
    subject: string;
    previewText?: string;
    bodyText: string;
    ctaLabel?: string;
    ctaUrl?: string;
  }
): Promise<{ created: boolean; campaignId?: string; totalRecipients: number; message: string }> {
  return apiFetch('/api/newsletter/admin/campaigns', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify(payload),
  });
}

export async function adminPreviewCampaign(campaignId: string): Promise<CampaignPreview> {
  const data = await apiFetch<{ preview: CampaignPreview }>(
    `/api/newsletter/admin/campaigns/${encodeURIComponent(campaignId)}/preview`,
    { credentials: 'include' }
  );
  return data.preview;
}

export async function adminSendTestCampaign(
  csrfToken: string,
  campaignId: string,
  email: string
): Promise<{ sent: boolean; message: string }> {
  return apiFetch(`/api/newsletter/admin/campaigns/${encodeURIComponent(campaignId)}/test`, {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify({ email }),
  });
}

export async function adminRetryCampaign(
  csrfToken: string,
  campaignId: string
): Promise<{ success: boolean; resetCount: number }> {
  return apiFetch(`/api/newsletter/admin/campaigns/${encodeURIComponent(campaignId)}/retry`, {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}

export async function adminProcessQueue(
  csrfToken: string,
  campaignId?: string
): Promise<{
  success: boolean;
  processed: number;
  sent: number;
  retried: number;
  failed: number;
  rateLimited: boolean;
  remainingPending: number;
}> {
  return apiFetch('/api/newsletter/admin/queue/process', {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify(campaignId ? { campaignId } : {}),
  });
}

export async function adminCheckEmailHealth(): Promise<EmailHealthReport> {
  const data = await apiFetch<{ health: EmailHealthReport }>(
    '/api/newsletter/admin/email-health',
    { credentials: 'include' }
  );
  return data.health;
}

export async function adminTriggerCampaign(
  csrfToken: string,
  postId: string,
  retryFailed = false
): Promise<{
  success: boolean;
  skipped?: boolean;
  message?: string;
  successfulSends: number;
  failedSends: number;
}> {
  return apiFetch(`/api/newsletter/admin/campaigns/${encodeURIComponent(postId)}/send`, {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
    body: JSON.stringify({ retryFailed }),
  });
}

// Public testimonials
export async function fetchApprovedTestimonials(): Promise<PublicTestimonial[]> {
  const data = await apiFetch<{ testimonials: PublicTestimonial[] }>('/api/testimonials');
  return data.testimonials || [];
}

export async function submitPublicTestimonial(payload: {
  name: string;
  email: string;
  designation?: string;
  organisation?: string;
  collaborationType?: string;
  message: string;
  rating?: number | null;
  imageData?: string | null;
  consentGiven: true;
  captchaToken: string;
  captchaAnswer: string;
  website?: string;
}): Promise<{ success: boolean; message: string }> {
  return apiFetch('/api/testimonials', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Protected admin testimonials
export async function adminFetchTestimonials(
  status?: TestimonialStatus
): Promise<AdminTestimonial[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await apiFetch<{ testimonials: AdminTestimonial[] }>(
    `/api/testimonials/admin/all${qs}`,
    {
      credentials: 'include',
    }
  );
  return data.testimonials || [];
}

export async function adminUpdateTestimonialStatus(
  csrfToken: string,
  id: string,
  status: TestimonialStatus
): Promise<AdminTestimonial> {
  const data = await apiFetch<{ testimonial: AdminTestimonial }>(
    `/api/testimonials/admin/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: csrfHeaders(csrfToken),
      body: JSON.stringify({ status }),
    }
  );
  return data.testimonial;
}

export async function adminUpdateTestimonial(
  csrfToken: string,
  id: string,
  payload: Partial<{
    name: string;
    designation: string | null;
    organisation: string | null;
    collaborationType: string | null;
    message: string;
    rating: number | null;
    status: TestimonialStatus;
  }>
): Promise<AdminTestimonial> {
  const data = await apiFetch<{ testimonial: AdminTestimonial }>(
    `/api/testimonials/admin/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: csrfHeaders(csrfToken),
      body: JSON.stringify(payload),
    }
  );
  return data.testimonial;
}

export async function adminDeleteTestimonial(csrfToken: string, id: string): Promise<void> {
  await apiFetch(`/api/testimonials/admin/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: csrfHeaders(csrfToken),
  });
}
