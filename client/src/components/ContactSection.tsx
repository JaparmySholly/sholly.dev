import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Send,
  Download,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import { fetchCaptcha, submitContact } from '../lib/api';
import { resolveContactFeedback, type ContactFeedbackState } from '../lib/contactFeedback';
import type { CaptchaChallenge } from '../types';

export default function ContactSection() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [copied, setCopied] = useState(false);
  const [pgpOpenMobile, setPgpOpenMobile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<ContactFeedbackState>({
    type: 'idle',
    text: '',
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

  const handleCopyFingerprint = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.pgpFingerprint);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captcha) {
      setFeedback({
        type: 'error',
        text: 'Security verification is unavailable. Please refresh the challenge.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: 'idle', text: '' });

    try {
      const res = await submitContact({
        name: form.name,
        email: form.email,
        message: form.message,
        captchaToken: captcha.token,
        captchaAnswer,
      });

      const nextFeedback = resolveContactFeedback(res);
      setFeedback(nextFeedback);
      if (nextFeedback.type === 'success' || nextFeedback.type === 'warning') {
        setForm({ name: '', email: '', message: '' });
      }
      setCaptchaAnswer('');
      await loadCaptcha();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send message. Please try again.',
      });
      await loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-10 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center mb-8 sm:mb-12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white">
            Secure Communications
          </h2>
          <p className="text-sm text-zinc-400 mt-2.5 max-w-xl mx-auto">
            Have a security project, research collaboration, or engineering inquiry? Send a
            verified message or encrypt sensitive disclosures with my PGP key.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* PGP Public Key Card: Collapsible below form on mobile, full left column on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="order-2 lg:order-1 lg:col-span-5 surface-deep rounded-2xl sm:rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 sm:gap-6"
          >
            {/* Mobile Compact Header Toggle */}
            <button
              type="button"
              onClick={() => setPgpOpenMobile((v) => !v)}
              aria-expanded={pgpOpenMobile}
              className="lg:hidden w-full flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-brand-purple/15 border border-brand-purple/30 flex items-center justify-center text-brand-violet shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-brand-violet">
                    PGP Cryptography
                  </span>
                  <span className="block text-sm font-semibold text-white truncate">
                    Encrypted Disclosures &amp; Public Key
                  </span>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300 shrink-0">
                {pgpOpenMobile ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            <div className={`${pgpOpenMobile ? 'block' : 'hidden'} lg:block space-y-4`}>
              <div className="hidden lg:flex items-center gap-2 text-xs font-mono text-brand-violet">
                <ShieldCheck className="w-4 h-4" />
                <span>PGP CRYPTOGRAPHY</span>
              </div>

              <h3 className="hidden lg:block text-xl font-semibold text-white">
                Encrypted Disclosures &amp; Audits
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                For sensitive vulnerability disclosures, audit reports, or private research files,
                encrypt your message using my verified PGP public key fingerprint below.
              </p>

              <div className="rounded-2xl bg-obsidian-900 border border-white/10 p-4 font-mono">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Public Key Fingerprint
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyFingerprint}
                    className="inline-flex items-center gap-1 text-[11px] text-brand-violet hover:text-white transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <code className="block text-xs text-zinc-200 leading-relaxed select-all break-all">
                  {PROFILE.pgpFingerprintLines[0]}
                  <br />
                  {PROFILE.pgpFingerprintLines[1]}
                </code>
              </div>
            </div>

            <div className={`${pgpOpenMobile ? 'block' : 'hidden'} lg:block space-y-2.5 pt-1`}>
              <a
                href={PROFILE.pgpKeyPath}
                download="pamilerin-ajagbe-pgp-public-key.asc"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-semibold text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-brand-violet" />
                Download Public Key (.asc)
              </a>
              <a
                href={PROFILE.resumePath}
                download="Pamilerin_Ajagbe_Resume.pdf"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-medium text-zinc-300 hover:text-white border border-white/10 hover:border-white/20 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Resume (PDF)
              </a>
            </div>
          </motion.div>

          {/* Contact Form: First on mobile for instant action, right column on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="order-1 lg:order-2 lg:col-span-7 surface-deep rounded-2xl sm:rounded-3xl p-5 sm:p-8"
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Jane Doe"
                    className="w-full px-4 py-3 rounded-2xl bg-obsidian-900 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet transition-colors"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={255}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="jane@example.com"
                    className="w-full px-4 py-3 rounded-2xl bg-obsidian-900 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet transition-colors"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={5000}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Share details about your project, audit, or inquiry..."
                  className="w-full px-4 py-3 rounded-2xl bg-obsidian-900 border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet transition-colors resize-none"
                />
              </div>

              {/* Server-Side Mathematical CAPTCHA */}
              <div>
                <label htmlFor="contact-captcha" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Security Verification (Server-Validated)
                </label>
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-obsidian-900 border border-white/10 focus-within:border-brand-violet transition-colors">
                  <span className="text-sm font-mono font-semibold text-brand-violet select-none whitespace-nowrap">
                    {captcha ? `${captcha.question} =` : 'Loading...'}
                  </span>
                  <input
                    id="contact-captcha"
                    type="text"
                    inputMode="numeric"
                    required
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value)}
                    placeholder="Answer"
                    className="w-full bg-transparent text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={loadCaptcha}
                    aria-label="Refresh math challenge"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {feedback.type !== 'idle' && (
                <div
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`px-4 py-3 rounded-2xl text-xs sm:text-sm border ${
                    feedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : feedback.type === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/35 text-amber-300'
                        : 'bg-red-500/10 border-red-500/30 text-red-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !captcha}
                className="btn-template-cta w-full py-3.5 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Transmitting...' : 'Send Message'}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
