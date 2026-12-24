import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Plus,
  Trash2,
  Edit3,
  CheckCircle,
  XCircle,
  Star,
  Mail,
  MessageSquareQuote,
  FileText,
  FolderKanban,
  Inbox,
  Users,
  Send,
  LogOut,
  Search,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  RefreshCw,
  Activity,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ApiError,
  adminCheckEmailHealth,
  adminCheckSession,
  adminCreateManualCampaign,
  adminCreatePost,
  adminCreateProject,
  adminDeleteContactMessage,
  adminDeletePost,
  adminDeleteProject,
  adminDeleteSubscriber,
  adminDeleteTestimonial,
  adminFetchAllPosts,
  adminFetchCampaigns,
  adminFetchContactMessages,
  adminFetchProjects,
  adminFetchSubscribers,
  adminFetchTestimonials,
  adminLogin,
  adminLogout,
  adminPreviewCampaign,
  adminProcessQueue,
  adminRetryCampaign,
  adminSendTestCampaign,
  adminToggleSubscriber,
  adminTriggerCampaign,
  adminUpdatePost,
  adminUpdateProject,
  adminUpdateTestimonial,
  adminUpdateTestimonialStatus,
  adminUploadBlogImage,
} from '../lib/api';
import BlogCoverUpload from '../components/BlogCoverUpload';
import AdminShollyPanel from '../components/AdminShollyPanel';
import { clearInMemoryShollyToken } from '../lib/shollyApi';
import { useTheme } from '../context/ThemeContext';
import { COLLABORATION_OPTIONS } from '../data/portfolioData';
import type {
  AdminContactMessage,
  AdminSubscriber,
  AdminTestimonial,
  BlogPost,
  CampaignPreview,
  EligibleCampaignPost,
  EmailHealthReport,
  NewsletterCampaign,
  NewsletterQueueStats,
  ProjectItem,
  SubscriberSummary,
  TestimonialStatus,
} from '../types';

type AdminTab = 'blog' | 'testimonials' | 'projects' | 'contacts' | 'subscribers' | 'campaigns' | 'sholly';

export default function AdminBlogPage() {
  const { theme } = useTheme();
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [csrfToken, setCsrfToken] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('blog');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // 1. Blog state
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [showPostForm, setShowPostForm] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    excerpt: '',
    content: '',
    category: 'Cybersecurity',
    coverImage: '',
    published: false,
  });
  const markdownRef = useRef<HTMLTextAreaElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const [showInlineUpload, setShowInlineUpload] = useState(false);
  const [inlineAlt, setInlineAlt] = useState('');
  const [inlineUploading, setInlineUploading] = useState(false);
  const [inlineProgress, setInlineProgress] = useState(0);
  const [inlineError, setInlineError] = useState('');

  // 2. Testimonials state
  const [testimonials, setTestimonials] = useState<AdminTestimonial[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | TestimonialStatus>('all');
  const [editingTestimonial, setEditingTestimonial] = useState<AdminTestimonial | null>(null);
  const [tForm, setTForm] = useState({
    name: '',
    designation: '',
    organisation: '',
    collaborationType: '',
    message: '',
    rating: '',
  });

  // 3. Projects state
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projForm, setProjForm] = useState({
    title: '',
    category: 'Cybersecurity',
    description: '',
    imageUrl: '',
    tags: '',
    link: '',
    github: '',
    architecture: '',
    highlights: '',
    featured: true,
    sortOrder: 0,
  });

  // 4. Contact messages state
  const [messages, setMessages] = useState<AdminContactMessage[]>([]);
  const [contactSearch, setContactSearch] = useState('');

  // 5. Subscribers state
  const [subscribers, setSubscribers] = useState<AdminSubscriber[]>([]);
  const [subSummary, setSubSummary] = useState<SubscriberSummary>({
    totalSubscribers: 0,
    activeSubscribers: 0,
    confirmedActive: 0,
    pendingConfirmation: 0,
    unsubscribed: 0,
  });
  const [subPagination, setSubPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [subFilter, setSubFilter] = useState<'all' | 'confirmed' | 'pending' | 'unsubscribed'>('all');
  const [subSearch, setSubSearch] = useState('');

  // 6. Campaigns & SMTP Diagnostics state
  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>([]);
  const [eligiblePosts, setEligiblePosts] = useState<EligibleCampaignPost[]>([]);
  const [queueStats, setQueueStats] = useState<NewsletterQueueStats>({
    sentLastHour: 0,
    hourlyLimit: 180,
    remainingHourlyBudget: 180,
    pendingInQueue: 0,
    batchSize: 15,
  });
  const [emailHealth, setEmailHealth] = useState<EmailHealthReport | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [showManualCampaignForm, setShowManualCampaignForm] = useState(false);
  const [manualCampaignForm, setManualCampaignForm] = useState({
    title: '',
    subject: '',
    previewText: '',
    bodyText: '',
    ctaLabel: '',
    ctaUrl: '',
  });
  const [previewData, setPreviewData] = useState<CampaignPreview | null>(null);
  const [previewMode, setPreviewMode] = useState<'html' | 'text'>('html');
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const handleAdminError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.status === 401) {
      setAuthenticated(false);
      setCsrfToken('');
      setError('Your session has expired. Please sign in again.');
      return;
    }
    setError(err instanceof Error ? err.message : fallback);
  };

  // Targeted per-tab refresh helpers (avoids firing 6 parallel requests on every single edit/delete)
  const applyCampaignData = (data: {
    campaigns: NewsletterCampaign[];
    eligiblePosts: EligibleCampaignPost[];
    queueStats: NewsletterQueueStats;
  }) => {
    setCampaigns(data.campaigns || []);
    setEligiblePosts(data.eligiblePosts || []);
    if (data.queueStats) setQueueStats(data.queueStats);
  };

  const refreshBlog = async () => {
    const [postList, campaignData] = await Promise.all([
      adminFetchAllPosts(),
      adminFetchCampaigns(),
    ]);
    setPosts(postList);
    applyCampaignData(campaignData);
  };
  const refreshTestimonials = async () => setTestimonials(await adminFetchTestimonials());
  const refreshProjects = async () => setProjects(await adminFetchProjects());
  const refreshContacts = async () => {
    const contactData = await adminFetchContactMessages();
    setMessages(contactData.messages || []);
  };
  const refreshSubscribers = async (page = subPagination.page, status = subFilter, search = subSearch) => {
    const subData = await adminFetchSubscribers({ page, limit: 25, status, search });
    setSubscribers(subData.subscribers || []);
    setSubSummary(
      subData.summary || {
        totalSubscribers: 0,
        activeSubscribers: 0,
        confirmedActive: 0,
        pendingConfirmation: 0,
        unsubscribed: 0,
      }
    );
    if (subData.pagination) setSubPagination(subData.pagination);
  };
  const refreshCampaigns = async () => applyCampaignData(await adminFetchCampaigns());

  const loadAll = async () => {
    setError('');
    setLoading(true);
    try {
      const [postList, testimonialList, projectList, contactData, subData, campaignData] =
        await Promise.all([
          adminFetchAllPosts(),
          adminFetchTestimonials(),
          adminFetchProjects(),
          adminFetchContactMessages(),
          adminFetchSubscribers({ page: 1, limit: 25 }),
          adminFetchCampaigns(),
        ]);
      setPosts(postList);
      setTestimonials(testimonialList);
      setProjects(projectList);
      setMessages(contactData.messages || []);
      setSubscribers(subData.subscribers || []);
      setSubSummary(
        subData.summary || {
          totalSubscribers: 0,
          activeSubscribers: 0,
          confirmedActive: 0,
          pendingConfirmation: 0,
          unsubscribed: 0,
        }
      );
      if (subData.pagination) setSubPagination(subData.pagination);
      applyCampaignData(campaignData);
      setAuthenticated(true);
    } catch (err) {
      handleAdminError(err, 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  // Guard against React StrictMode double-mount firing duplicate initial session checks in dev
  const sessionCheckStarted = useRef(false);
  useEffect(() => {
    if (sessionCheckStarted.current) return;
    sessionCheckStarted.current = true;
    adminCheckSession()
      .then(async (session) => {
        if (session.authenticated) {
          setAdminEmail(session.email);
          setCsrfToken(session.csrfToken);
          await loadAll();
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setAuthenticated(false);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to verify session.');
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!emailInput.trim() || !passwordInput) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await adminLogin(emailInput.trim(), passwordInput);
      setAdminEmail(res.email);
      setCsrfToken(res.csrfToken);
      setPasswordInput('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email address or password.');
      setAuthenticated(false);
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      clearInMemoryShollyToken();
      await adminLogout(csrfToken);
    } catch {
      // Clear local state regardless
    } finally {
      clearInMemoryShollyToken();
      setCsrfToken('');
      setAdminEmail('');
      setAuthenticated(false);
      setNotice('');
      setError('');
    }
  };

  const handleInlineImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setInlineError('');
    setInlineUploading(true);
    setInlineProgress(5);
    try {
      const uploaded = await adminUploadBlogImage(csrfToken, file, setInlineProgress);
      const safeAlt = (inlineAlt.trim() || file.name.replace(/\.[^.]+$/, '') || 'Article image')
        .replace(/[\[\]]/g, '');
      const snippet = `\n![${safeAlt}](${uploaded.url})\n`;

      const textarea = markdownRef.current;
      const start = textarea ? textarea.selectionStart : postForm.content.length;
      const end = textarea ? textarea.selectionEnd : postForm.content.length;
      const nextContent =
        postForm.content.slice(0, start) + snippet + postForm.content.slice(end);

      setPostForm((prev) => ({ ...prev, content: nextContent }));
      setInlineAlt('');
      setShowInlineUpload(false);

      requestAnimationFrame(() => {
        if (textarea) {
          textarea.focus();
          const pos = start + snippet.length;
          textarea.setSelectionRange(pos, pos);
        }
      });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Inline image upload failed.');
    } finally {
      setInlineUploading(false);
      setTimeout(() => setInlineProgress(0), 600);
      if (inlineFileRef.current) inlineFileRef.current.value = '';
    }
  };

  // Blog handlers
  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = {
        title: postForm.title,
        excerpt: postForm.excerpt,
        content: postForm.content,
        category: postForm.category,
        coverImage: postForm.coverImage.trim() || null,
        published: postForm.published,
      };
      if (editingPostId) {
        await adminUpdatePost(csrfToken, editingPostId, payload);
      } else {
        await adminCreatePost(csrfToken, payload);
      }
      setShowPostForm(false);
      setEditingPostId(null);
      setPostForm({
        title: '',
        excerpt: '',
        content: '',
        category: 'Cybersecurity',
        coverImage: '',
        published: false,
      });
      setNotice('Article saved.');
      await refreshBlog();
    } catch (err) {
      handleAdminError(err, 'Failed to save article.');
    }
  };

  const handleTogglePublish = async (post: BlogPost) => {
    setError('');
    try {
      await adminUpdatePost(csrfToken, post.id, { published: !post.published });
      await refreshBlog();
    } catch (err) {
      handleAdminError(err, 'Failed to update publication status.');
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm('Delete this article permanently?')) return;
    setError('');
    try {
      await adminDeletePost(csrfToken, id);
      setNotice('Article deleted.');
      await refreshBlog();
    } catch (err) {
      handleAdminError(err, 'Failed to delete article.');
    }
  };

  // Testimonials handlers
  const handleTestimonialStatus = async (id: string, status: TestimonialStatus) => {
    setError('');
    try {
      await adminUpdateTestimonialStatus(csrfToken, id, status);
      await refreshTestimonials();
    } catch (err) {
      handleAdminError(err, 'Failed to update testimonial status.');
    }
  };

  const handleSaveTestimonialEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTestimonial) return;
    setError('');
    try {
      await adminUpdateTestimonial(csrfToken, editingTestimonial.id, {
        name: tForm.name,
        designation: tForm.designation.trim() || null,
        organisation: tForm.organisation.trim() || null,
        collaborationType: tForm.collaborationType.trim() || null,
        message: tForm.message,
        rating: tForm.rating ? Number(tForm.rating) : null,
      });
      setEditingTestimonial(null);
      setNotice('Testimonial updated.');
      await refreshTestimonials();
    } catch (err) {
      handleAdminError(err, 'Failed to update testimonial.');
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    if (!window.confirm('Delete this testimonial permanently?')) return;
    setError('');
    try {
      await adminDeleteTestimonial(csrfToken, id);
      await refreshTestimonials();
    } catch (err) {
      handleAdminError(err, 'Failed to delete testimonial.');
    }
  };

  // Projects handlers
  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = {
        title: projForm.title,
        category: projForm.category,
        description: projForm.description,
        imageUrl: projForm.imageUrl.trim() || null,
        tags: projForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        link: projForm.link,
        github: projForm.github,
        architecture: projForm.architecture,
        highlights: projForm.highlights
          .split('\n')
          .map((h) => h.trim())
          .filter(Boolean),
        featured: projForm.featured,
        sortOrder: Number(projForm.sortOrder) || 0,
      };
      if (editingProjectId) {
        await adminUpdateProject(csrfToken, editingProjectId, payload);
      } else {
        await adminCreateProject(csrfToken, payload);
      }
      setShowProjectForm(false);
      setEditingProjectId(null);
      setProjForm({
        title: '',
        category: 'Cybersecurity',
        description: '',
        imageUrl: '',
        tags: '',
        link: '',
        github: '',
        architecture: '',
        highlights: '',
        featured: true,
        sortOrder: 0,
      });
      setNotice('Project saved.');
      await refreshProjects();
    } catch (err) {
      handleAdminError(err, 'Failed to save project.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!window.confirm('Delete this project from MySQL?')) return;
    setError('');
    try {
      await adminDeleteProject(csrfToken, id);
      await refreshProjects();
    } catch (err) {
      handleAdminError(err, 'Failed to delete project.');
    }
  };

  // Contact handlers
  const handleDeleteMessage = async (id: string) => {
    if (!window.confirm('Delete this contact message?')) return;
    setError('');
    try {
      await adminDeleteContactMessage(csrfToken, id);
      await refreshContacts();
    } catch (err) {
      handleAdminError(err, 'Failed to delete message.');
    }
  };

  // Subscriber & Campaign handlers
  const handleToggleSub = async (sub: AdminSubscriber) => {
    setError('');
    try {
      await adminToggleSubscriber(csrfToken, sub.id, !sub.active);
      await refreshSubscribers();
    } catch (err) {
      handleAdminError(err, 'Failed to update subscriber.');
    }
  };

  const handleDeleteSub = async (id: string) => {
    if (!window.confirm('Remove this subscriber permanently?')) return;
    setError('');
    try {
      await adminDeleteSubscriber(csrfToken, id);
      await refreshSubscribers();
    } catch (err) {
      handleAdminError(err, 'Failed to delete subscriber.');
    }
  };

  const handleCampaignDispatch = async (postId: string, retryFailed: boolean) => {
    setError('');
    setNotice('');
    try {
      const res = await adminTriggerCampaign(csrfToken, postId, retryFailed);
      setNotice(
        res.message ||
          `Campaign queued/processed: ${res.successfulSends} sent, ${res.failedSends} failed.`
      );
      await refreshCampaigns();
    } catch (err) {
      handleAdminError(err, 'Campaign dispatch failed.');
    }
  };

  const handleCheckEmailHealth = async () => {
    setCheckingHealth(true);
    setError('');
    try {
      const report = await adminCheckEmailHealth();
      setEmailHealth(report);
    } catch (err) {
      handleAdminError(err, 'Failed to verify SMTP connection.');
    } finally {
      setCheckingHealth(false);
    }
  };

  const handleProcessQueue = async (campaignId?: string) => {
    setProcessingQueue(true);
    setError('');
    setNotice('');
    try {
      const res = await adminProcessQueue(csrfToken, campaignId);
      setNotice(
        res.rateLimited
          ? `Hourly limit reached (${res.remainingPending} remaining in queue). Will resume automatically.`
          : `Processed ${res.processed} delivery(ies): ${res.sent} sent, ${res.retried} scheduled for retry, ${res.failed} failed. ${res.remainingPending} pending.`
      );
      await refreshCampaigns();
    } catch (err) {
      handleAdminError(err, 'Failed to process newsletter queue.');
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleRetryCampaign = async (campaignId: string) => {
    setError('');
    setNotice('');
    try {
      const res = await adminRetryCampaign(csrfToken, campaignId);
      setNotice(`Queued ${res.resetCount} failed delivery(ies) for retry.`);
      await refreshCampaigns();
    } catch (err) {
      handleAdminError(err, 'Failed to retry campaign deliveries.');
    }
  };

  const handlePreviewCampaign = async (campaignId: string) => {
    setError('');
    try {
      const preview = await adminPreviewCampaign(campaignId);
      setPreviewData(preview);
      setPreviewMode('html');
      setTestEmailAddress(adminEmail || '');
    } catch (err) {
      handleAdminError(err, 'Failed to load campaign preview.');
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewData || !testEmailAddress.trim()) return;
    setSendingTest(true);
    setError('');
    setNotice('');
    try {
      const res = await adminSendTestCampaign(csrfToken, previewData.id, testEmailAddress.trim());
      setNotice(res.message);
    } catch (err) {
      handleAdminError(err, 'Failed to send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleCreateManualCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await adminCreateManualCampaign(csrfToken, {
        title: manualCampaignForm.title,
        subject: manualCampaignForm.subject,
        previewText: manualCampaignForm.previewText || undefined,
        bodyText: manualCampaignForm.bodyText,
        ctaLabel: manualCampaignForm.ctaLabel || undefined,
        ctaUrl: manualCampaignForm.ctaUrl || undefined,
      });
      setNotice(res.message);
      setManualCampaignForm({
        title: '',
        subject: '',
        previewText: '',
        bodyText: '',
        ctaLabel: '',
        ctaUrl: '',
      });
      setShowManualCampaignForm(false);
      await refreshCampaigns();
    } catch (err) {
      handleAdminError(err, 'Failed to create manual campaign.');
    }
  };

  if (checkingSession) {
    return (
      <main className="min-h-[70vh] flex items-center justify-center px-4 py-20">
        <div className="text-sm text-zinc-400">Verifying admin session...</div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="min-h-[75vh] flex items-center justify-center px-4 py-16">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md surface-deep rounded-3xl p-8 space-y-5 shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <img
              src={theme === 'dark' ? '/logo-full.png' : '/logo-full-dark.png'}
              alt="Pamilerin Ajagbe"
              className="h-14 w-auto object-contain select-none"
            />
            <div className="inline-flex items-center gap-1.5 text-brand-violet text-[11px] font-mono">
              <Lock className="w-3.5 h-3.5" />
              <span>ADMINISTRATION PORTAL</span>
            </div>
            <h1 className="text-2xl font-semibold text-white">Sign In</h1>
            <p className="text-xs text-zinc-400">
              Sign in with your administrator email and password.
            </p>
          </div>

          <div className="space-y-3.5">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="admin@japarmysholly.dev"
                className="w-full px-4 py-3 rounded-2xl bg-obsidian-900 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet transition-colors"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-4 pr-11 py-3 rounded-2xl bg-obsidian-900 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-template-cta w-full py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </main>
    );
  }

  const pendingTestimonials = testimonials.filter((t) => t.status === 'pending').length;
  const filteredTestimonials =
    statusFilter === 'all' ? testimonials : testimonials.filter((t) => t.status === statusFilter);
  const filteredMessages = contactSearch.trim()
    ? messages.filter((m) =>
        `${m.name} ${m.email} ${m.message}`.toLowerCase().includes(contactSearch.toLowerCase())
      )
    : messages;
  const filteredSubscribers = subscribers.filter((s) => {
    if (subFilter === 'confirmed' && !(s.active && s.confirmed)) return false;
    if (subFilter === 'pending' && !(s.active && !s.confirmed)) return false;
    if (subFilter === 'unsubscribed' && s.active) return false;
    if (subSearch.trim() && !s.email.toLowerCase().includes(subSearch.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const tabs: { id: AdminTab; label: string; count?: number; icon: typeof FileText; badge?: number }[] = [
    { id: 'sholly', label: 'SHOLLY AI', icon: Sparkles },
    { id: 'blog', label: 'Blog', count: posts.length, icon: FileText },
    {
      id: 'testimonials',
      label: 'Testimonials',
      count: testimonials.length,
      icon: MessageSquareQuote,
      badge: pendingTestimonials,
    },
    { id: 'projects', label: 'Projects', count: projects.length, icon: FolderKanban },
    { id: 'contacts', label: 'Contacts', count: messages.length, icon: Inbox },
    { id: 'subscribers', label: 'Subscribers', count: subscribers.length, icon: Users },
    { id: 'campaigns', label: 'Campaigns', count: campaigns.length, icon: Send },
  ];

  return (
    <main className="min-h-screen py-14 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <img
            src={theme === 'dark' ? '/logo-mark.png' : '/logo-mark-dark.png'}
            alt="Japarmy Sholly"
            className="h-9 w-auto object-contain select-none"
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-white">Portfolio Admin</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Signed in as <span className="text-zinc-200">{adminEmail}</span> (HttpOnly cookie
              session)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs text-zinc-300 border border-white/15 hover:bg-white/10 self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* 6-Tab Navigation */}
      <div className="flex flex-wrap gap-2 mb-8">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
                setNotice('');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
                activeTab === tab.id
                  ? 'bg-brand-purple/30 text-white border-brand-violet'
                  : 'bg-obsidian-950 text-zinc-400 border-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}{typeof tab.count === 'number' ? ` (${tab.count})` : ''}
              {tab.badge ? (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* TAB 1: BLOG POSTS */}
      {activeTab === 'blog' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingPostId(null);
                setShowPostForm((v) => !v);
              }}
              className="btn-template-cta px-5 py-2.5 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {showPostForm ? 'Close Editor' : 'New Article'}
            </button>
          </div>

          {showPostForm && (
            <form onSubmit={handleSavePost} className="surface-deep rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white">
                {editingPostId ? 'Edit Article' : 'Create Article'}
              </h2>
              <input
                type="text"
                required
                value={postForm.title}
                onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                placeholder="Article title"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={postForm.category}
                  onChange={(e) => setPostForm({ ...postForm, category: e.target.value })}
                  placeholder="Category"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={postForm.excerpt}
                  onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })}
                  placeholder="Short excerpt"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
              </div>

              <BlogCoverUpload
                csrfToken={csrfToken}
                value={postForm.coverImage}
                onChange={(url) => setPostForm((prev) => ({ ...prev, coverImage: url }))}
              />

              {/* Markdown Editor with Inline Image Upload Toolbar */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-t-xl bg-obsidian-950 border border-white/10 border-b-0">
                  <span className="text-[11px] font-mono text-zinc-400">Markdown Content</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowInlineUpload((v) => !v);
                        setInlineError('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-white bg-brand-purple/25 hover:bg-brand-purple/40 border border-brand-violet/40 transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-brand-violet" />
                      Insert Image
                    </button>
                  </div>
                </div>

                {showInlineUpload && (
                  <div className="p-3.5 bg-obsidian-950/90 border-x border-white/10 space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={inlineAlt}
                        onChange={(e) => setInlineAlt(e.target.value)}
                        placeholder="Image description / alt text (for accessibility)"
                        className="flex-1 px-3 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
                      />
                      <input
                        ref={inlineFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(e) => handleInlineImageUpload(e.target.files?.[0])}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={inlineUploading}
                        onClick={() => inlineFileRef.current?.click()}
                        className="btn-template-cta px-4 py-2 rounded-full text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                      >
                        {inlineUploading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Uploading {inlineProgress}%
                          </>
                        ) : (
                          'Choose Image'
                        )}
                      </button>
                    </div>
                    {inlineUploading && (
                      <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-cta-gradient transition-all duration-150"
                          style={{ width: `${inlineProgress}%` }}
                        />
                      </div>
                    )}
                    {inlineError && <p className="text-xs text-red-400">{inlineError}</p>}
                  </div>
                )}

                <textarea
                  ref={markdownRef}
                  rows={10}
                  required
                  value={postForm.content}
                  onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                  placeholder="Write Markdown content here... Use 'Insert Image' above to upload and insert images at your cursor."
                  className="w-full px-4 py-3 rounded-b-xl bg-obsidian-900 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-brand-violet"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={postForm.published}
                  onChange={(e) => setPostForm({ ...postForm, published: e.target.checked })}
                />
                Publish immediately
              </label>
              <div>
                <button
                  type="submit"
                  className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
                >
                  Save Article
                </button>
              </div>
            </form>
          )}

          <div className="surface-deep rounded-3xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="px-5 py-4">Title</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-4 font-medium text-white">{post.title}</td>
                    <td className="px-5 py-4 text-zinc-400">{post.category}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] ${
                          post.published
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-500/20 text-zinc-400'
                        }`}
                      >
                        {post.published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(post)}
                        className="px-3 py-1 rounded-full border border-white/15 text-zinc-200 hover:bg-white/10"
                      >
                        {post.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setPostForm({
                            title: post.title,
                            excerpt: post.excerpt,
                            content: post.content,
                            category: post.category,
                            coverImage: post.cover_image || '',
                            published: post.published,
                          });
                          setShowPostForm(true);
                        }}
                        className="p-1.5 rounded-full border border-white/15 text-zinc-200 hover:bg-white/10"
                        aria-label="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="p-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {posts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-zinc-500">
                      No articles yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TESTIMONIALS */}
      {activeTab === 'testimonials' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium capitalize border ${
                  statusFilter === st
                    ? 'bg-brand-purple/25 text-white border-brand-violet'
                    : 'bg-obsidian-950 text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                {st} (
                {st === 'all'
                  ? testimonials.length
                  : testimonials.filter((t) => t.status === st).length}
                )
              </button>
            ))}
          </div>

          {editingTestimonial && (
            <form
              onSubmit={handleSaveTestimonialEdit}
              className="surface-deep rounded-3xl p-6 space-y-4 border border-brand-purple/40"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Edit Testimonial — {editingTestimonial.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingTestimonial(null)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={tForm.name}
                  onChange={(e) => setTForm({ ...tForm, name: e.target.value })}
                  className="px-3.5 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  value={tForm.designation}
                  onChange={(e) => setTForm({ ...tForm, designation: e.target.value })}
                  placeholder="Designation"
                  className="px-3.5 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  value={tForm.organisation}
                  onChange={(e) => setTForm({ ...tForm, organisation: e.target.value })}
                  placeholder="Organisation"
                  className="px-3.5 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <select
                  value={tForm.collaborationType}
                  onChange={(e) => setTForm({ ...tForm, collaborationType: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
                >
                  <option value="">Collaboration Type</option>
                  {COLLABORATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={4}
                required
                minLength={15}
                value={tForm.message}
                onChange={(e) => setTForm({ ...tForm, message: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
              />
              <button
                type="submit"
                className="btn-template-cta px-5 py-2 rounded-full text-xs font-semibold text-white"
              >
                Save Changes
              </button>
            </form>
          )}

          <div className="space-y-4">
            {filteredTestimonials.map((item) => (
              <div key={item.id} className="surface-deep rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-white">{item.name}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] capitalize ${
                          item.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : item.status === 'rejected'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {[item.designation, item.organisation].filter(Boolean).join(' • ') ||
                        'No role/organisation provided'}
                    </p>
                    <p className="text-xs text-zinc-500 inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{item.email}</span>
                      <span>&bull;</span>
                      <span>{new Date(item.createdAt).toLocaleString()}</span>
                    </p>
                  </div>
                  {item.rating && (
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= item.rating! ? 'text-amber-400 fill-amber-400' : 'text-zinc-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-sm text-zinc-200 bg-obsidian-900/70 rounded-2xl p-4 border border-white/[0.06]">
                  &ldquo;{item.message}&rdquo;
                </p>

                <div className="flex flex-wrap gap-2 justify-end">
                  {item.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleTestimonialStatus(item.id, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Approve
                    </button>
                  )}
                  {item.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => handleTestimonialStatus(item.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTestimonial(item);
                      setTForm({
                        name: item.name,
                        designation: item.designation || '',
                        organisation: item.organisation || '',
                        collaborationType: item.collaborationType || '',
                        message: item.message,
                        rating: item.rating ? String(item.rating) : '',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs text-zinc-200 border border-white/15"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTestimonial(item.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs text-red-400 border border-red-500/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {filteredTestimonials.length === 0 && (
              <div className="surface-deep rounded-3xl p-10 text-center text-sm text-zinc-500">
                No testimonials for this filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingProjectId(null);
                setShowProjectForm((v) => !v);
              }}
              className="btn-template-cta px-5 py-2.5 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {showProjectForm ? 'Close Form' : 'New Project'}
            </button>
          </div>

          {showProjectForm && (
            <form onSubmit={handleSaveProject} className="surface-deep rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white">
                {editingProjectId ? 'Edit Project' : 'Create Project'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={projForm.title}
                  onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                  placeholder="Project title"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={projForm.category}
                  onChange={(e) => setProjForm({ ...projForm, category: e.target.value })}
                  placeholder="Category (e.g. AI Security)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  required
                  value={projForm.github}
                  onChange={(e) => setProjForm({ ...projForm, github: e.target.value })}
                  placeholder="GitHub URL"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  required
                  value={projForm.link}
                  onChange={(e) => setProjForm({ ...projForm, link: e.target.value })}
                  placeholder="Live / Repo URL"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={projForm.tags}
                  onChange={(e) => setProjForm({ ...projForm, tags: e.target.value })}
                  placeholder="Technologies (comma-separated, e.g. React, Python)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
                <input
                  type="url"
                  value={projForm.imageUrl}
                  onChange={(e) => setProjForm({ ...projForm, imageUrl: e.target.value })}
                  placeholder="Preview image URL (optional)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
                />
              </div>
              <textarea
                rows={2}
                required
                value={projForm.description}
                onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
                placeholder="Project summary"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
              />
              <textarea
                rows={3}
                required
                value={projForm.architecture}
                onChange={(e) => setProjForm({ ...projForm, architecture: e.target.value })}
                placeholder="System architecture overview"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
              />
              <textarea
                rows={3}
                value={projForm.highlights}
                onChange={(e) => setProjForm({ ...projForm, highlights: e.target.value })}
                placeholder="Implementation highlights (one per line)"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-sm text-white"
              />
              <button
                type="submit"
                className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
              >
                Save Project
              </button>
            </form>
          )}

          <div className="surface-deep rounded-3xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="px-5 py-4">Title</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Technologies</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {projects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-4 font-medium text-white">{proj.title}</td>
                    <td className="px-5 py-4 text-zinc-400">{proj.category || 'Cybersecurity'}</td>
                    <td className="px-5 py-4 text-zinc-400">{proj.tags.join(', ')}</td>
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProjectId(proj.id);
                          setProjForm({
                            title: proj.title,
                            category: proj.category || 'Cybersecurity',
                            description: proj.description,
                            imageUrl: proj.imageUrl || '',
                            tags: proj.tags.join(', '),
                            link: proj.link,
                            github: proj.github,
                            architecture: proj.architecture,
                            highlights: proj.highlights.join('\n'),
                            featured: proj.featured ?? true,
                            sortOrder: proj.sortOrder ?? 0,
                          });
                          setShowProjectForm(true);
                        }}
                        className="p-1.5 rounded-full border border-white/15 text-zinc-200 hover:bg-white/10"
                        aria-label="Edit project"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(proj.id)}
                        className="p-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10"
                        aria-label="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {projects.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-zinc-500">
                      No projects in MySQL yet. Run prisma seed or create one above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CONTACT MESSAGES */}
      {activeTab === 'contacts' && (
        <div className="space-y-5">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search messages..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-obsidian-950 border border-white/10 text-xs text-white"
            />
          </div>

          <div className="space-y-4">
            {filteredMessages.map((msg) => (
              <div key={msg.id} className="surface-deep rounded-3xl p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{msg.name}</h3>
                    <p className="text-xs text-zinc-400">
                      {msg.email} &bull; {new Date(msg.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] ${
                        msg.emailNotified
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {msg.emailNotified ? 'Email Sent' : 'Stored Only'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="p-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10"
                      aria-label="Delete message"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-zinc-200 whitespace-pre-wrap bg-obsidian-900/70 p-4 rounded-2xl border border-white/[0.06]">
                  {msg.message}
                </p>
              </div>
            ))}
            {filteredMessages.length === 0 && (
              <div className="surface-deep rounded-3xl p-10 text-center text-sm text-zinc-500">
                No contact messages yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: NEWSLETTER SUBSCRIBERS */}
      {activeTab === 'subscribers' && (
        <div className="space-y-5">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="surface-deep rounded-2xl p-4 border border-white/[0.06]">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Total Subscribers</p>
              <p className="text-2xl font-semibold text-white mt-1">{subSummary.totalSubscribers}</p>
            </div>
            <div className="surface-deep rounded-2xl p-4 border border-emerald-500/20">
              <p className="text-[11px] uppercase tracking-wider text-emerald-400">
                Confirmed &amp; Active
              </p>
              <p className="text-2xl font-semibold text-emerald-300 mt-1">
                {subSummary.confirmedActive}
              </p>
            </div>
            <div className="surface-deep rounded-2xl p-4 border border-amber-500/20">
              <p className="text-[11px] uppercase tracking-wider text-amber-400">
                Pending Confirmation
              </p>
              <p className="text-2xl font-semibold text-amber-300 mt-1">
                {subSummary.pendingConfirmation}
              </p>
            </div>
            <div className="surface-deep rounded-2xl p-4 border border-white/[0.06]">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">Unsubscribed</p>
              <p className="text-2xl font-semibold text-zinc-300 mt-1">{subSummary.unsubscribed}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `All (${subSummary.totalSubscribers})` },
                  { id: 'confirmed', label: `Confirmed (${subSummary.confirmedActive})` },
                  { id: 'pending', label: `Pending (${subSummary.pendingConfirmation})` },
                  { id: 'unsubscribed', label: `Unsubscribed (${subSummary.unsubscribed})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSubFilter(f.id);
                    refreshSubscribers(1, f.id, subSearch).catch((err) =>
                      handleAdminError(err, 'Failed to filter subscribers.')
                    );
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
                    subFilter === f.id
                      ? 'bg-brand-purple/25 text-white border-brand-violet'
                      : 'bg-obsidian-950 text-zinc-400 border-white/10 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    refreshSubscribers(1, subFilter, subSearch).catch((err) =>
                      handleAdminError(err, 'Failed to search subscribers.')
                    );
                  }
                }}
                placeholder="Search email..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-obsidian-950 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          <div className="surface-deep rounded-3xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="px-5 py-4">Email</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Subscribed</th>
                  <th className="px-5 py-4">Confirmed</th>
                  <th className="px-5 py-4">Consent</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredSubscribers.map((sub) => (
                  <tr key={sub.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-4 font-medium text-white">{sub.email}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] ${
                          !sub.active
                            ? 'bg-zinc-500/20 text-zinc-400'
                            : sub.confirmed
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {!sub.active
                          ? 'Unsubscribed'
                          : sub.confirmed
                            ? 'Confirmed & Active'
                            : 'Pending Confirmation'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-zinc-400 whitespace-nowrap">
                      {new Date(sub.subscribedAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4 text-zinc-400 whitespace-nowrap">
                      {sub.confirmedAt ? new Date(sub.confirmedAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-5 py-4 text-zinc-400 whitespace-nowrap">
                      {sub.consentAt ? new Date(sub.consentAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleSub(sub)}
                        className="px-3 py-1 rounded-full border border-white/15 text-zinc-200 hover:bg-white/10"
                      >
                        {sub.active ? 'Deactivate' : 'Reactivate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(sub.id)}
                        className="p-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10"
                        aria-label="Delete subscriber"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredSubscribers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-zinc-500">
                      No subscribers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {subPagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                Page {subPagination.page} of {subPagination.totalPages} ({subPagination.total}{' '}
                matching)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={subPagination.page <= 1}
                  onClick={() =>
                    refreshSubscribers(subPagination.page - 1, subFilter, subSearch).catch((err) =>
                      handleAdminError(err, 'Failed to load previous page.')
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full border border-white/15 disabled:opacity-40 hover:bg-white/10"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={subPagination.page >= subPagination.totalPages}
                  onClick={() =>
                    refreshSubscribers(subPagination.page + 1, subFilter, subSearch).catch((err) =>
                      handleAdminError(err, 'Failed to load next page.')
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full border border-white/15 disabled:opacity-40 hover:bg-white/10"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: NEWSLETTER CAMPAIGNS & QUEUE */}
      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          {/* Top Controls: SMTP Health + Queue Budget + Manual Campaign */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Queue Status & Rate Budget */}
            <div className="surface-deep rounded-3xl p-5 border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Delivery Queue &amp; Hourly Limit</h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Namecheap Stellar Plus rate guard ({queueStats.batchSize} emails/batch)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={processingQueue}
                  onClick={() => handleProcessQueue()}
                  className="btn-template-cta px-4 py-2 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {processingQueue ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  Process Pending Queue
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="rounded-2xl bg-obsidian-950/70 p-3 border border-white/[0.05]">
                  <p className="text-[10px] uppercase text-zinc-500">Sent (Last Hour)</p>
                  <p className="text-base font-semibold text-white font-mono mt-0.5">
                    {queueStats.sentLastHour} / {queueStats.hourlyLimit}
                  </p>
                </div>
                <div className="rounded-2xl bg-obsidian-950/70 p-3 border border-white/[0.05]">
                  <p className="text-[10px] uppercase text-zinc-500">Hourly Budget Left</p>
                  <p className="text-base font-semibold text-emerald-300 font-mono mt-0.5">
                    {queueStats.remainingHourlyBudget}
                  </p>
                </div>
                <div className="rounded-2xl bg-obsidian-950/70 p-3 border border-white/[0.05]">
                  <p className="text-[10px] uppercase text-zinc-500">Pending Queue</p>
                  <p className="text-base font-semibold text-amber-300 font-mono mt-0.5">
                    {queueStats.pendingInQueue}
                  </p>
                </div>
              </div>
            </div>

            {/* SMTP / Email Transport Diagnostics */}
            <div className="surface-deep rounded-3xl p-5 border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Email Transport Health</h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Verify live SMTP / Resend connection &amp; authentication
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkingHealth}
                  onClick={handleCheckEmailHealth}
                  className="px-4 py-2 rounded-full text-xs font-semibold border border-white/15 text-zinc-200 hover:bg-white/10 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {checkingHealth ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Activity className="w-3.5 h-3.5 text-brand-violet" />
                  )}
                  Check SMTP Health
                </button>
              </div>
              {emailHealth ? (
                <div
                  className={`rounded-2xl p-3 text-xs border ${
                    emailHealth.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                    <span className="uppercase font-mono text-[11px]">
                      Provider: {emailHealth.provider}
                      {emailHealth.host ? ` (${emailHealth.host}:${emailHealth.port})` : ''}
                    </span>
                    <span>{emailHealth.ok ? 'Connected' : 'Attention Needed'}</span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-90">{emailHealth.message}</p>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Click &ldquo;Check SMTP Health&rdquo; to test connectivity without sending any email.
                </p>
              )}
            </div>
          </div>

          {/* Action Bar: Create Manual Campaign */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">Campaign History</h2>
            <button
              type="button"
              onClick={() => setShowManualCampaignForm((v) => !v)}
              className="btn-template-cta px-4 py-2 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {showManualCampaignForm ? 'Close Composer' : 'New Manual Campaign'}
            </button>
          </div>

          {showManualCampaignForm && (
            <form
              onSubmit={handleCreateManualCampaign}
              className="surface-deep rounded-3xl p-6 space-y-4 border border-brand-violet/30"
            >
              <h3 className="text-sm font-semibold text-white">Compose Manual Newsletter Campaign</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={manualCampaignForm.title}
                  onChange={(e) =>
                    setManualCampaignForm({ ...manualCampaignForm, title: e.target.value })
                  }
                  placeholder="Campaign title (shown inside email)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={manualCampaignForm.subject}
                  onChange={(e) =>
                    setManualCampaignForm({ ...manualCampaignForm, subject: e.target.value })
                  }
                  placeholder="Email subject line"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={manualCampaignForm.previewText}
                onChange={(e) =>
                  setManualCampaignForm({ ...manualCampaignForm, previewText: e.target.value })
                }
                placeholder="Preview / preheader text (optional)"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
              />
              <textarea
                rows={5}
                required
                value={manualCampaignForm.bodyText}
                onChange={(e) =>
                  setManualCampaignForm({ ...manualCampaignForm, bodyText: e.target.value })
                }
                placeholder="Write your newsletter message here (separate paragraphs with a blank line)..."
                className="w-full px-4 py-3 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={manualCampaignForm.ctaLabel}
                  onChange={(e) =>
                    setManualCampaignForm({ ...manualCampaignForm, ctaLabel: e.target.value })
                  }
                  placeholder="Optional CTA button label (e.g. Read More)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
                />
                <input
                  type="url"
                  value={manualCampaignForm.ctaUrl}
                  onChange={(e) =>
                    setManualCampaignForm({ ...manualCampaignForm, ctaUrl: e.target.value })
                  }
                  placeholder="Optional CTA URL (https://japarmysholly.dev/...)"
                  className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualCampaignForm(false)}
                  className="px-4 py-2 rounded-full text-xs text-zinc-400 border border-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-template-cta px-5 py-2 rounded-full text-xs font-semibold text-white"
                >
                  Queue Campaign for Confirmed Subscribers
                </button>
              </div>
            </form>
          )}

          {/* Published Articles Without a Campaign Yet */}
          {eligiblePosts.length > 0 && (
            <div className="surface-deep rounded-3xl p-5 border border-white/[0.06] space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Published Articles Not Yet Dispatched
              </h3>
              <div className="divide-y divide-white/[0.06]">
                {eligiblePosts.map((post) => (
                  <div
                    key={post.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">{post.title}</p>
                      <p className="text-[11px] text-zinc-500">
                        {post.category} • Published {new Date(post.publishedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCampaignDispatch(post.id, false)}
                      className="btn-template-cta px-4 py-1.5 rounded-full text-xs font-semibold text-white"
                    >
                      Queue &amp; Send Newsletter
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Campaign History Table */}
          <div className="surface-deep rounded-3xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="px-5 py-4">Campaign / Article</th>
                  <th className="px-5 py-4">Created</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Delivery Progress</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {campaigns.map((camp) => (
                  <tr key={camp.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <p className="font-medium text-white">{camp.title}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {camp.blogPost
                          ? `Article: ${camp.blogPost.title} (${camp.blogPost.category})`
                          : 'Manual Campaign'}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-zinc-400 whitespace-nowrap">
                      {new Date(camp.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] capitalize ${
                          camp.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : camp.status === 'completed_with_errors' || camp.status === 'failed'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {camp.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 min-w-[200px]">
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-300 mb-1">
                        <span>
                          {camp.sentCount}/{camp.totalRecipients} sent
                        </span>
                        <span>{camp.progressPercent}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-cta-gradient transition-all"
                          style={{ width: `${camp.progressPercent}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-1 font-mono">
                        {camp.pendingCount} pending • {camp.failedCount} failed
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handlePreviewCampaign(camp.id)}
                        className="px-3 py-1 rounded-full border border-white/15 text-zinc-200 hover:bg-white/10"
                      >
                        Preview / Test
                      </button>
                      {camp.pendingCount > 0 && (
                        <button
                          type="button"
                          disabled={processingQueue}
                          onClick={() => handleProcessQueue(camp.id)}
                          className="px-3 py-1 rounded-full border border-brand-violet/40 text-brand-violet hover:bg-brand-purple/15"
                        >
                          Process
                        </button>
                      )}
                      {camp.failedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRetryCampaign(camp.id)}
                          className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        >
                          Retry Failed ({camp.failedCount})
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {campaigns.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-zinc-500">
                      No newsletter campaigns yet. Publishing a new blog article automatically
                      queues a campaign here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Campaign Preview & Send Test Email Modal */}
          {previewData && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-3xl max-h-[90vh] surface-deep rounded-3xl border border-white/15 flex flex-col overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-brand-violet uppercase">Campaign Preview</p>
                    <h3 className="text-sm font-semibold text-white truncate">
                      {previewData.subject}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewData(null)}
                    className="p-2 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white"
                    aria-label="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Mode Switch + Send Test Email */}
                <div className="px-6 py-3 bg-obsidian-950/60 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('html')}
                      className={`px-3 py-1 rounded-full text-xs border ${
                        previewMode === 'html'
                          ? 'bg-brand-purple/25 text-white border-brand-violet'
                          : 'text-zinc-400 border-white/10'
                      }`}
                    >
                      HTML View
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('text')}
                      className={`px-3 py-1 rounded-full text-xs border ${
                        previewMode === 'text'
                          ? 'bg-brand-purple/25 text-white border-brand-violet'
                          : 'text-zinc-400 border-white/10'
                      }`}
                    >
                      Plain Text
                    </button>
                  </div>

                  <form onSubmit={handleSendTestEmail} className="flex items-center gap-2">
                    <input
                      type="email"
                      required
                      value={testEmailAddress}
                      onChange={(e) => setTestEmailAddress(e.target.value)}
                      placeholder="Send test email to..."
                      className="px-3.5 py-1.5 rounded-full bg-obsidian-900 border border-white/15 text-xs text-white w-52"
                    />
                    <button
                      type="submit"
                      disabled={sendingTest}
                      className="btn-template-cta px-4 py-1.5 rounded-full text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {sendingTest ? 'Sending...' : 'Send Test Email'}
                    </button>
                  </form>
                </div>

                <div className="flex-1 overflow-auto p-4 bg-[#F4F4F7] dark:bg-[#0B0B0F]">
                  {previewMode === 'html' ? (
                    <iframe
                      title="Email HTML Preview"
                      srcDoc={previewData.html}
                      sandbox=""
                      className="w-full min-h-[460px] rounded-2xl border border-[#EAEAEA] dark:border-white/10 bg-white"
                    />
                  ) : (
                    <pre className="p-4 rounded-2xl bg-obsidian-950 border border-white/10 text-xs text-zinc-200 whitespace-pre-wrap font-mono">
                      {previewData.text}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'sholly' && <AdminShollyPanel csrfToken={csrfToken} />}
    </main>
  );
}
