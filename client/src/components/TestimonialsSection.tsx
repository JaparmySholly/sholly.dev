import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  X,
  Upload,
  RefreshCw,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { COLLABORATION_OPTIONS } from '../data/portfolioData';
import {
  fetchApprovedTestimonials,
  fetchCaptcha,
  resolveAssetUrl,
  submitPublicTestimonial,
} from '../lib/api';
import type { CaptchaChallenge, PublicTestimonial } from '../types';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function TestimonialsSection() {
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    designation: '',
    organisation: '',
    collaborationType: '',
    message: '',
    rating: 0,
    imageData: null as string | null,
    imagePreviewName: '',
    consentGiven: false,
    website: '', // honeypot
  });

  useEffect(() => {
    fetchApprovedTestimonials()
      .then((list) => {
        setTestimonials(list);
        setActiveIndex(0);
      })
      .catch(() => setTestimonials([]))
      .finally(() => setLoading(false));
  }, []);

  const loadCaptcha = useCallback(async () => {
    try {
      const challenge = await fetchCaptcha();
      setCaptcha(challenge);
      setCaptchaAnswer('');
    } catch {
      setCaptcha(null);
    }
  }, []);

  const openModal = () => {
    setFormError('');
    setSubmittedMsg('');
    setModalOpen(true);
    loadCaptcha();
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFormError('Profile image must be a PNG, JPEG, or WebP file.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setFormError('Profile image must be 1 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFormError('');
      setForm((prev) => ({
        ...prev,
        imageData: typeof reader.result === 'string' ? reader.result : null,
        imagePreviewName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.consentGiven) {
      setFormError('Please confirm consent to publish your testimonial and name.');
      return;
    }
    if (!captcha) {
      setFormError('Security verification unavailable. Please refresh the challenge.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicTestimonial({
        name: form.name,
        email: form.email,
        designation: form.designation || undefined,
        organisation: form.organisation || undefined,
        collaborationType: form.collaborationType || undefined,
        message: form.message,
        rating: form.rating > 0 ? form.rating : null,
        imageData: form.imageData,
        consentGiven: true,
        captchaToken: captcha.token,
        captchaAnswer,
        website: form.website,
      });

      setSubmittedMsg(res.message);
      setForm({
        name: '',
        email: '',
        designation: '',
        organisation: '',
        collaborationType: '',
        message: '',
        rating: 0,
        imageData: null,
        imagePreviewName: '',
        consentGiven: false,
        website: '',
      });
      setCaptchaAnswer('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit testimonial.');
      await loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const active = testimonials[activeIndex] || null;

  const ratedItems = testimonials.filter((t) => typeof t.rating === 'number' && t.rating > 0);
  const averageRating =
    ratedItems.length > 0
      ? (ratedItems.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedItems.length).toFixed(1)
      : null;

  const goPrev = () =>
    setActiveIndex((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1));
  const goNext = () =>
    setActiveIndex((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1));

  return (
    <section id="testimonials" className="py-10 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Header matching template.png */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center mb-6 sm:mb-10"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white">
            What Clients Are Saying
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 max-w-xl mx-auto">
            Real experiences from people and organisations I&apos;ve had the opportunity to work
            with.
          </p>
        </motion.div>

        {/* Deep Black Split Card reproducing template.png */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="surface-deep rounded-[28px] p-5 sm:p-10 lg:p-12 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        >
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-pulse">
              <div className="lg:col-span-5 space-y-4">
                <div className="h-7 w-44 rounded bg-white/10" />
                <div className="flex gap-2">
                  {[0, 1, 2].map((n) => (
                    <div key={n} className="w-10 h-10 rounded-full bg-white/10" />
                  ))}
                </div>
                <div className="h-4 w-52 rounded bg-white/5" />
              </div>
              <div className="lg:col-span-7 space-y-3">
                <div className="h-4 w-full rounded bg-white/10" />
                <div className="h-4 w-5/6 rounded bg-white/10" />
                <div className="h-4 w-2/3 rounded bg-white/5" />
              </div>
            </div>
          ) : active ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Column: Heading + Overlapping Avatar Row + Star Rating + Active Attribution */}
              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-2xl sm:text-[1.75rem] font-semibold leading-snug text-white">
                  Verified Client
                  <br />
                  Feedback
                </h3>

                {/* Avatar Stack Switcher + Subtle Rating Display (matching template.png) */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center -space-x-2.5">
                    {testimonials.slice(0, 5).map((item, idx) => {
                      const isSelected = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          aria-label={`Read testimonial from ${item.name}`}
                          className={`relative w-10 h-10 rounded-full overflow-hidden border-2 transition-all flex items-center justify-center text-xs font-semibold ${
                            isSelected
                              ? 'border-brand-violet z-10 scale-110 bg-brand-purple/30 text-white'
                              : 'border-obsidian-950 bg-obsidian-800 text-zinc-300 opacity-75 hover:opacity-100'
                          }`}
                        >
                          {item.imageUrl ? (
                            <img
                              src={resolveAssetUrl(item.imageUrl) || ''}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{getInitials(item.name)}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Subtle Star Rating (shown only if rating was provided) */}
                  {(active.rating || averageRating) && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-zinc-300">
                        {active.rating ? active.rating.toFixed(1) : averageRating}
                      </span>
                      <div className="flex items-center gap-0.5" aria-label="Rating">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= (active.rating || Math.round(Number(averageRating) || 0))
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-zinc-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Active Client Attribution */}
                <div>
                  <p className="text-sm font-medium text-white">
                    {active.name}
                    {active.designation ? (
                      <span className="text-zinc-400 font-normal">, {active.designation}</span>
                    ) : null}
                    {active.organisation ? (
                      <span className="text-zinc-400 font-normal"> at {active.organisation}</span>
                    ) : null}
                  </p>
                  {active.collaborationType && (
                    <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-[11px] font-mono text-brand-violet bg-brand-purple/15 border border-brand-purple/30">
                      {active.collaborationType}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Column: Quoted Testimonial + Switcher Controls + CTA */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                <blockquote className="text-sm sm:text-base lg:text-[17px] text-zinc-200 leading-relaxed">
                  &ldquo;{active.message}&rdquo;
                </blockquote>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    {testimonials.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={goPrev}
                          aria-label="Previous testimonial"
                          className="w-9 h-9 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={goNext}
                          aria-label="Next testimonial"
                          className="w-9 h-9 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-mono text-zinc-500 ml-1">
                          {activeIndex + 1} / {testimonials.length}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={openModal}
                    className="btn-template-cta inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-white"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Share Your Experience
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Honest Empty State (zero fabricated testimonials) */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-center">
              <div className="lg:col-span-5 space-y-2 sm:space-y-3">
                <h3 className="text-xl sm:text-[1.75rem] font-semibold leading-snug text-white">
                  Share Your <span className="hidden lg:inline"><br /></span>Experience
                </h3>
                <p className="text-xs text-zinc-500">
                  All submissions are reviewed before publication.
                </p>
              </div>
              <div className="lg:col-span-7 space-y-4 sm:space-y-5">
                <p className="text-xs sm:text-base text-zinc-300 leading-relaxed">
                  Have we collaborated on academic research, cybersecurity engineering, or a
                  software development project? Verified client and student testimonials will appear
                  here once reviewed and approved.
                </p>
                <button
                  type="button"
                  onClick={openModal}
                  className="btn-template-cta w-full sm:w-auto justify-center inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold text-white"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  Leave a Testimonial
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Testimonial Submission Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative z-10 w-full max-w-xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 bg-obsidian-950 border-b border-white/10">
                <h3 className="text-base font-semibold text-white">Share Your Experience</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto">
                {submittedMsg ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <h4 className="text-xl font-semibold text-white">Thank You!</h4>
                    <p className="text-sm text-zinc-300 leading-relaxed max-w-md mx-auto">
                      {submittedMsg}
                    </p>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Honeypot field hidden from real users */}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      className="hidden"
                      aria-hidden="true"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="t-name" className="block text-xs font-medium text-zinc-300 mb-1">
                          Full Name *
                        </label>
                        <input
                          id="t-name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={150}
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          placeholder="Your full name"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
                        />
                      </div>
                      <div>
                        <label htmlFor="t-email" className="block text-xs font-medium text-zinc-300 mb-1">
                          Email Address * <span className="text-zinc-500 font-normal">(kept private)</span>
                        </label>
                        <input
                          id="t-email"
                          type="email"
                          required
                          maxLength={255}
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="you@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="t-designation" className="block text-xs font-medium text-zinc-300 mb-1">
                          Job Title / Role (optional)
                        </label>
                        <input
                          id="t-designation"
                          type="text"
                          maxLength={150}
                          value={form.designation}
                          onChange={(e) => setForm({ ...form, designation: e.target.value })}
                          placeholder="e.g. MSc Student, Operations Lead"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
                        />
                      </div>
                      <div>
                        <label htmlFor="t-org" className="block text-xs font-medium text-zinc-300 mb-1">
                          Organisation / Company (optional)
                        </label>
                        <input
                          id="t-org"
                          type="text"
                          maxLength={180}
                          value={form.organisation}
                          onChange={(e) => setForm({ ...form, organisation: e.target.value })}
                          placeholder="Company or institution"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                      <div>
                        <label htmlFor="t-collab" className="block text-xs font-medium text-zinc-300 mb-1">
                          How We Worked Together (optional)
                        </label>
                        <select
                          id="t-collab"
                          value={form.collaborationType}
                          onChange={(e) => setForm({ ...form, collaborationType: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white focus:outline-none focus:border-brand-violet"
                        >
                          <option value="">Select category</option>
                          {COLLABORATION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Optional 1-5 Star Rating */}
                      <div>
                        <span className="block text-xs font-medium text-zinc-300 mb-1.5">
                          Rating (optional)
                        </span>
                        <div className="flex items-center gap-1.5 py-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  rating: prev.rating === star ? 0 : star,
                                }))
                              }
                              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                              className="p-0.5 transition-transform hover:scale-110"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= form.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-zinc-600'
                                }`}
                              />
                            </button>
                          ))}
                          {form.rating > 0 && (
                            <span className="text-xs text-zinc-400 ml-1">{form.rating}/5</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="t-message" className="block text-xs font-medium text-zinc-300 mb-1">
                        Your Testimonial *
                      </label>
                      <textarea
                        id="t-message"
                        rows={4}
                        required
                        minLength={15}
                        maxLength={2000}
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                        placeholder="Share what we worked on and your experience..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet resize-none"
                      />
                    </div>

                    {/* Optional Profile Image Upload */}
                    <div>
                      <span className="block text-xs font-medium text-zinc-300 mb-1">
                        Profile Image (optional — PNG, JPEG, or WebP, max 1 MB)
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-obsidian-950 border border-white/10 hover:border-brand-violet/60 text-xs text-zinc-300 cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5 text-brand-violet" />
                          <span>{form.imagePreviewName || 'Upload photo'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                        {form.imageData && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                imageData: null,
                                imagePreviewName: '',
                              }))
                            }
                            className="text-xs text-zinc-400 hover:text-white"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Server-Signed Math CAPTCHA */}
                    <div>
                      <label htmlFor="t-captcha" className="block text-xs font-medium text-zinc-300 mb-1">
                        Security Verification *
                      </label>
                      <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-obsidian-950 border border-white/10 focus-within:border-brand-violet">
                        <span className="text-sm font-mono font-semibold text-brand-violet whitespace-nowrap">
                          {captcha ? `${captcha.question} =` : 'Loading...'}
                        </span>
                        <input
                          id="t-captcha"
                          type="text"
                          inputMode="numeric"
                          required
                          value={captchaAnswer}
                          onChange={(e) => setCaptchaAnswer(e.target.value)}
                          placeholder="Answer"
                          className="w-full bg-transparent text-sm font-mono text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={loadCaptcha}
                          aria-label="Refresh math verification"
                          className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Consent Checkbox */}
                    <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        required
                        checked={form.consentGiven}
                        onChange={(e) => setForm({ ...form, consentGiven: e.target.checked })}
                        className="mt-0.5 accent-brand-purple"
                      />
                      <span>
                        I confirm that I give permission for my testimonial, name, and optional
                        role/organisation to be published on this portfolio. My email will remain
                        private.
                      </span>
                    </label>

                    {formError && (
                      <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                        {formError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !captcha}
                      className="btn-template-cta w-full py-3 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      {submitting ? 'Submitting...' : 'Submit Testimonial for Review'}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
