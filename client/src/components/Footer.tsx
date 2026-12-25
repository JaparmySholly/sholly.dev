import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import { subscribeNewsletter } from '../lib/api';
import { useTheme } from '../context/ThemeContext';

export default function Footer() {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'duplicate' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setLoading(true);
    setStatus('idle');
    setMessage('');

    try {
      const res = await subscribeNewsletter(trimmed);
      if (res.status === 'active') {
        setStatus('duplicate');
      } else {
        setStatus('success');
        setEmail('');
      }
      setMessage(res.message);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Subscription failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="border-t border-[#E9E4EF] dark:border-[#26262E] bg-[#EFEBF5] dark:bg-[#111116]/80 mt-8 sm:mt-10 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Responsive Footer Grid: compact 2-column links row on mobile, 4-column layout on desktop */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-start">
          {/* Col 1: Official Brand Mark + Pamilerin Ajagbe Identity + Tagline */}
          <div className="md:col-span-4 space-y-3.5">
            <Link to="/" className="inline-flex items-center gap-3 group" aria-label="Pamilerin Ajagbe Home">
              <img
                src={theme === 'dark' ? '/logo-mark.png' : '/logo-mark-dark.png'}
                alt="Pamilerin Ajagbe Logo"
                className="h-9 sm:h-10 w-auto object-contain select-none transition-transform duration-300 group-hover:scale-105"
              />
              <div>
                <span className="block text-base font-semibold tracking-tight text-white">
                  {PROFILE.fullName}
                </span>
                <span className="block text-[11px] text-zinc-400">
                  Cybersecurity &amp; Software Engineering
                </span>
              </div>
            </Link>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
              Get the latest cybersecurity articles, DFIR research notes, and engineering insights
              delivered straight to your inbox.
            </p>
            <p className="hidden md:block text-[11px] text-zinc-500 pt-2">
              &copy; {new Date().getFullYear()} {PROFILE.fullName}. All Rights Reserved.
            </p>
          </div>

          {/* Col 2 & 3: Quick Links + Social Media side-by-side on mobile, separate columns on desktop */}
          <div className="grid grid-cols-2 gap-6 md:contents">
            {/* Col 2: Quick Links */}
            <div className="md:col-span-2">
              <h3 className="text-xs font-semibold text-white mb-3.5">Quick Links</h3>
              <ul className="space-y-2.5 text-xs text-zinc-400">
                <li>
                  <a href="/#home" className="hover:text-white transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="/#about" className="hover:text-white transition-colors">
                    About Me
                  </a>
                </li>
                <li>
                  <a href="/#highlights" className="hover:text-white transition-colors">
                    Experience
                  </a>
                </li>
                <li>
                  <a href="/#services" className="hover:text-white transition-colors">
                    Services
                  </a>
                </li>
                <li>
                  <Link to="/testimonials" className="hover:text-white transition-colors">
                    Testimonials
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="hover:text-white transition-colors">
                    Blog
                  </Link>
                </li>
                <li>
                  <a
                    href={PROFILE.resumePath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    Resume
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Social Media */}
            <div className="md:col-span-2">
              <h3 className="text-xs font-semibold text-white mb-3.5">Social Media</h3>
              <ul className="space-y-2.5 text-xs text-zinc-400">
                {PROFILE.socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-white transition-colors"
                    >
                      {s.label}
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={`mailto:${PROFILE.email}`}
                    className="inline-flex items-center gap-1 hover:text-white transition-colors"
                  >
                    Email
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Col 4: Bordered "Subscribe to my Newsletter" Card */}
          <div className="md:col-span-4">
            <div className="surface-card rounded-2xl p-4 sm:p-5">
              <h3 className="text-xs font-semibold text-white mb-3">
                Subscribe to my Newsletter
              </h3>
              <form onSubmit={handleSubscribe} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  disabled={loading}
                  className="w-full px-4 py-2.5 rounded-full bg-white text-[#171717] placeholder:text-zinc-500 border border-[#EAEAEA] dark:border-transparent text-base sm:text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-violet disabled:opacity-60"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-template-cta w-full sm:w-auto justify-center px-6 py-2.5 sm:py-2 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Subscribing...
                      </>
                    ) : (
                      'Subscribe'
                    )}
                  </button>
                </div>
              </form>

              {status !== 'idle' && (
                <p
                  className={`mt-3 text-[11px] leading-relaxed ${
                    status === 'success'
                      ? 'text-emerald-400'
                      : status === 'duplicate'
                        ? 'text-brand-violet'
                        : 'text-red-400'
                  }`}
                >
                  {message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Copyright */}
        <p className="md:hidden text-center text-[11px] text-zinc-500 mt-8 pt-5 border-t border-white/[0.06]">
          &copy; {new Date().getFullYear()} {PROFILE.fullName}. All Rights Reserved.
        </p>
      </div>
    </footer>
  );
}
