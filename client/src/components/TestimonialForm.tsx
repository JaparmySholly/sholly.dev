import { useCallback, useEffect, useState } from 'react';
import { Star, Upload, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
import { fetchCaptcha, submitPublicTestimonial } from '../lib/api';
import type { CaptchaChallenge } from '../types';

const RELATIONSHIP_OPTIONS = [
  { value: 'Software Development', label: 'Client — Software Development' },
  { value: 'Web Application Development', label: 'Client — Web Application Development' },
  { value: 'Business Solutions', label: 'Client / Partner — Business Solutions' },
  { value: 'Academic Support', label: 'Student / Researcher — Academic Support' },
  { value: 'Other', label: 'Colleague / Collaborator / Other' },
] as const;

interface TestimonialFormProps {
  idPrefix?: string;
  onSuccessClose?: () => void;
  closeLabel?: string;
}

export default function TestimonialForm({
  idPrefix = 't',
  onSuccessClose,
  closeLabel = 'Close',
}: TestimonialFormProps) {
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

  const loadCaptcha = useCallback(async () => {
    try {
      const challenge = await fetchCaptcha();
      setCaptcha(challenge);
      setCaptchaAnswer('');
    } catch {
      setCaptcha(null);
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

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
      await loadCaptcha();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit testimonial.');
      await loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedMsg) {
    return (
      <div className="py-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h4 className="text-xl font-semibold text-white">Thank You!</h4>
        <p className="text-sm text-zinc-300 leading-relaxed max-w-md mx-auto">
          {submittedMsg}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onSuccessClose ? (
            <button
              type="button"
              onClick={onSuccessClose}
              className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
            >
              {closeLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSubmittedMsg('')}
              className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
            >
              Submit Another Testimonial
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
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
          <label htmlFor={`${idPrefix}-name`} className="block text-xs font-medium text-zinc-300 mb-1">
            Full Name *
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            required
            minLength={2}
            maxLength={150}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Your full name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-email`} className="block text-xs font-medium text-zinc-300 mb-1">
            Email Address * <span className="text-zinc-500 font-normal">(kept private)</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            required
            maxLength={255}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${idPrefix}-designation`} className="block text-xs font-medium text-zinc-300 mb-1">
            Professional Role / Job Title (optional)
          </label>
          <input
            id={`${idPrefix}-designation`}
            type="text"
            maxLength={150}
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            placeholder="e.g. MSc Student, Founder, Operations Lead"
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-org`} className="block text-xs font-medium text-zinc-300 mb-1">
            Organisation / Company (optional)
          </label>
          <input
            id={`${idPrefix}-org`}
            type="text"
            maxLength={180}
            value={form.organisation}
            onChange={(e) => setForm({ ...form, organisation: e.target.value })}
            placeholder="Company, team, or institution"
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        <div>
          <label htmlFor={`${idPrefix}-collab`} className="block text-xs font-medium text-zinc-300 mb-1">
            Relationship / How We Worked Together
          </label>
          <select
            id={`${idPrefix}-collab`}
            value={form.collaborationType}
            onChange={(e) => setForm({ ...form, collaborationType: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white focus:outline-none focus:border-brand-violet"
          >
            <option value="">Select relationship</option>
            {RELATIONSHIP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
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
        <label htmlFor={`${idPrefix}-message`} className="block text-xs font-medium text-zinc-300 mb-1">
          Your Testimonial *
        </label>
        <textarea
          id={`${idPrefix}-message`}
          rows={4}
          required
          minLength={15}
          maxLength={2000}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Share what we worked on and your experience working together..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet resize-none"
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
        <label htmlFor={`${idPrefix}-captcha`} className="block text-xs font-medium text-zinc-300 mb-1">
          Security Verification *
        </label>
        <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-obsidian-950 border border-white/10 focus-within:border-brand-violet">
          <span className="text-sm font-mono font-semibold text-brand-violet whitespace-nowrap">
            {captcha ? `${captcha.question} =` : 'Loading...'}
          </span>
          <input
            id={`${idPrefix}-captcha`}
            type="text"
            inputMode="numeric"
            required
            value={captchaAnswer}
            onChange={(e) => setCaptchaAnswer(e.target.value)}
            placeholder="Answer"
            className="w-full bg-transparent text-base sm:text-sm font-mono text-white focus:outline-none"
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
          I confirm that I give permission for my testimonial, name, and optional role/organisation
          to be published on this portfolio after review. My email will remain private.
        </span>
      </label>

      {formError && (
        <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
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
  );
}
