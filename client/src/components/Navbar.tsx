import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PROFILE } from '../data/portfolioData';
import { useTheme } from '../context/ThemeContext';
import ThemeToggle from './ThemeToggle';

export function BrandMark({ className = 'h-8 w-auto' }: { className?: string }) {
  const { theme } = useTheme();
  return (
    <img
      src={theme === 'dark' ? '/logo-mark.png' : '/logo-mark-dark.png'}
      alt="Pamilerin Ajagbe Logo"
      className={`${className} object-contain select-none`}
    />
  );
}

const navLinks = [
  { label: 'About Me', href: '/#about' },
  { label: 'Experience', href: '/#highlights' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Services', href: '/#services' },
  { label: 'Testimonials', href: '/testimonials' },
  { label: 'Blog', href: '/blog' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-50 w-full bg-[#FAF9FC]/90 dark:bg-[#0B0B0F]/85 backdrop-blur-xl border-b border-[#E9E4EF] dark:border-[#26262E] transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-3">
        {/* Left: Official Transparent Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0" aria-label="Pamilerin Ajagbe Home">
          <BrandMark className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-105" />
          <span className="text-sm font-semibold tracking-tight text-[#19151F] dark:text-white/95">
            {PROFILE.shortName}
          </span>
        </Link>

        {/* Center: Floating Pill Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-[#15151C]/90 border border-[#E9E4EF] dark:border-[#26262E] shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
        >
          {navLinks.map((item) => {
            const isRoute = !item.href.startsWith('/#');
            const active =
              isRoute &&
              (item.href === '/testimonials'
                ? location.pathname === '/testimonials'
                : location.pathname.startsWith(item.href));
            if (isRoute) {
              return (
                <Link
                  key={item.label}
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#873EFF]/15 text-[#873EFF] dark:bg-white/10 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-[#19151F] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            }
            return (
              <a
                key={item.label}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#19151F] dark:hover:text-white transition-colors"
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right: Theme Switcher + Resume + Signature Purple-to-Peach Gradient CTA Pill */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
          <a
            href={PROFILE.resumePath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-[#19151F] dark:text-zinc-300 hover:text-[#873EFF] dark:hover:text-white bg-white dark:bg-transparent border border-[#E9E4EF] dark:border-white/10 hover:border-[#873EFF]/40 dark:hover:border-white/25 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Resume
          </a>
          <a
            href="/#contact"
            className="btn-template-cta px-5 py-2.5 rounded-full text-xs font-semibold text-white tracking-wide"
          >
            Contact Me
          </a>
        </div>

        {/* Mobile Theme Switcher + Menu Button */}
        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-white dark:bg-white/5 border border-[#E9E4EF] dark:border-white/10 text-[#19151F] dark:text-zinc-200 hover:text-[#873EFF] dark:hover:text-white transition-colors"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden overflow-hidden bg-[#FAF9FC]/98 dark:bg-[#0B0B0F]/95 backdrop-blur-xl border-t border-[#E9E4EF] dark:border-white/10 shadow-xl"
          >
            <div className="px-5 py-5 space-y-2">
              {navLinks.map((item) => {
                const isRoute = !item.href.startsWith('/#');
                const active =
                  isRoute &&
                  (item.href === '/testimonials'
                    ? location.pathname === '/testimonials'
                    : location.pathname.startsWith(item.href));
                return isRoute ? (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`block px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#873EFF]/15 text-[#873EFF] dark:bg-white/10 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-[#19151F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-[#19151F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    {item.label}
                  </a>
                );
              })}
              <div className="pt-3 flex flex-col gap-2.5 border-t border-white/10">
                <a
                  href={PROFILE.resumePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium text-zinc-200 border border-white/15 bg-white/5"
                >
                  <Download className="w-4 h-4" />
                  Download Resume
                </a>
                <a
                  href="/#contact"
                  onClick={() => setOpen(false)}
                  className="btn-template-cta text-center px-5 py-2.5 rounded-full text-sm font-semibold text-white"
                >
                  Contact Me
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
