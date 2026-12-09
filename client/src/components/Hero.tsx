import { motion } from 'framer-motion';
import { Github, Linkedin, Twitter, Download, ArrowRight } from 'lucide-react';
import { HERO_ROLES, PROFILE } from '../data/portfolioData';
import { useTheme } from '../context/ThemeContext';

export default function Hero() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section
      id="home"
      className="relative pt-8 pb-0 sm:pt-10 lg:pt-12 overflow-hidden bg-[#FAF9FC] dark:bg-[#0B0B0F] transition-colors duration-200"
    >
      {/* Subtle warm-light lavender & peach radial depth (light mode only) */}
      {!isDark && (
        <div
          className="pointer-events-none absolute inset-0 select-none"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(ellipse 58% 52% at 18% 42%, rgba(135, 62, 255, 0.13), transparent 70%), radial-gradient(ellipse 52% 48% at 84% 32%, rgba(255, 164, 119, 0.16), transparent 70%), radial-gradient(ellipse 46% 42% at 52% 18%, rgba(168, 85, 247, 0.08), transparent 68%)',
          }}
        />
      )}
      {/* Flowing violet-to-gold translucent silk wave matching template.png */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1440 620"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            {/* Primary silk ribbon fill: adapts between rich lavender-peach (light) and deep violet-gold (dark) */}
            <linearGradient id="waveBodyMain" x1="0%" y1="62%" x2="100%" y2="35%">
              <stop offset="0%" stopColor={isDark ? '#6D28D9' : '#873EFF'} stopOpacity={isDark ? '0.34' : '0.34'} />
              <stop offset="28%" stopColor={isDark ? '#9333EA' : '#9B5CFF'} stopOpacity={isDark ? '0.22' : '0.24'} />
              <stop offset="52%" stopColor={isDark ? '#A855F7' : '#B784FF'} stopOpacity={isDark ? '0.14' : '0.17'} />
              <stop offset="76%" stopColor={isDark ? '#C88B72' : '#F8AD85'} stopOpacity={isDark ? '0.18' : '0.26'} />
              <stop offset="100%" stopColor={isDark ? '#D99B52' : '#FFA477'} stopOpacity={isDark ? '0.24' : '0.34'} />
            </linearGradient>

            {/* Secondary upper translucent fold sweeping from upper-center to mid-right */}
            <linearGradient id="waveBodyUpper" x1="25%" y1="10%" x2="100%" y2="55%">
              <stop offset="0%" stopColor="#873EFF" stopOpacity={isDark ? '0.02' : '0.06'} />
              <stop offset="45%" stopColor={isDark ? '#A855F7' : '#B784FF'} stopOpacity={isDark ? '0.11' : '0.18'} />
              <stop offset="78%" stopColor={isDark ? '#D4956A' : '#FFA477'} stopOpacity={isDark ? '0.16' : '0.22'} />
              <stop offset="100%" stopColor={isDark ? '#E6A960' : '#FFA477'} stopOpacity={isDark ? '0.05' : '0.10'} />
            </linearGradient>

            {/* Luminous crisp edge filaments along the wave crest */}
            <linearGradient id="waveStrokePrimary" x1="0%" y1="60%" x2="100%" y2="38%">
              <stop offset="0%" stopColor="#873EFF" stopOpacity={isDark ? '0.2' : '0.35'} />
              <stop offset="22%" stopColor={isDark ? '#A855F7' : '#873EFF'} stopOpacity={isDark ? '0.72' : '0.82'} />
              <stop offset="46%" stopColor={isDark ? '#C084FC' : '#A855F7'} stopOpacity={isDark ? '0.45' : '0.58'} />
              <stop offset="72%" stopColor={isDark ? '#D89882' : '#F59A6C'} stopOpacity={isDark ? '0.58' : '0.72'} />
              <stop offset="92%" stopColor={isDark ? '#E5A860' : '#FFA477'} stopOpacity={isDark ? '0.68' : '0.82'} />
              <stop offset="100%" stopColor={isDark ? '#E5A860' : '#FFA477'} stopOpacity="0.22" />
            </linearGradient>

            <linearGradient id="waveStrokeSecondary" x1="0%" y1="70%" x2="100%" y2="42%">
              <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.15" />
              <stop offset="26%" stopColor="#9333EA" stopOpacity="0.55" />
              <stop offset="52%" stopColor="#B07CC6" stopOpacity="0.32" />
              <stop offset="80%" stopColor="#D49762" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#F0B66A" stopOpacity="0.25" />
            </linearGradient>

            <filter id="waveSoftBlur" x="-10%" y="-20%" width="120%" height="140%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
            <filter id="waveEdgeGlow" x="-5%" y="-15%" width="110%" height="130%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Soft atmospheric glow under left purple twist & right amber crest */}
          <ellipse
            cx="210"
            cy="350"
            rx="240"
            ry="110"
            fill="#7C3AED"
            fillOpacity="0.14"
            filter="url(#waveSoftBlur)"
          />
          <ellipse
            cx="1210"
            cy="245"
            rx="260"
            ry="120"
            fill="#D49558"
            fillOpacity="0.09"
            filter="url(#waveSoftBlur)"
          />

          {/* Upper translucent silk fold arching across top-right (matching template.png) */}
          <path
            d="M420 120 C 660 25, 930 20, 1145 125 C 1275 188, 1365 255, 1480 278 L 1480 355 C 1340 310, 1225 225, 1085 162 C 895 76, 650 85, 420 165 Z"
            fill="url(#waveBodyUpper)"
            filter="url(#waveSoftBlur)"
          />

          {/* Main twisted violet-to-gold silk ribbon band */}
          <path
            d="M-60 322 C 125 298, 255 398, 385 375 C 520 350, 620 205, 805 188 C 990 172, 1185 245, 1485 335 L 1485 408 C 1215 305, 1010 232, 820 245 C 635 258, 520 402, 375 405 C 245 408, 125 362, -60 402 Z"
            fill="url(#waveBodyMain)"
          />

          {/* Crisp luminous crest & crossing filaments reproducing template.png's ribbon twist */}
          <path
            d="M-50 325 C 120 305, 255 408, 390 368 C 525 328, 635 190, 825 182 C 1015 174, 1215 248, 1475 342"
            stroke="url(#waveStrokePrimary)"
            strokeWidth="1.6"
            filter="url(#waveEdgeGlow)"
          />
          <path
            d="M-50 385 C 130 380, 260 342, 395 385 C 535 428, 665 235, 860 212 C 1055 189, 1250 275, 1475 388"
            stroke="url(#waveStrokeSecondary)"
            strokeWidth="1.25"
          />
          <path
            d="M640 72 C 855 42, 1055 68, 1215 152 C 1320 208, 1395 270, 1475 318"
            stroke="url(#waveStrokePrimary)"
            strokeWidth="1.1"
            strokeOpacity="0.55"
          />
        </svg>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Mobile & Tablet (< lg): Dedicated Mobile-First Hero Composition */}
        <div className="lg:hidden flex flex-col items-center text-center pt-1 pb-8">
          {/* Compact Transparent Portrait Cutout */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex justify-center items-end"
          >
            <img
              src="/sholly-cutout.png"
              alt="Pamilerin Ajagbe — Cybersecurity Engineer and Software Developer"
              className="w-auto h-[230px] sm:h-[280px] max-w-full object-contain object-bottom block select-none drop-shadow-[0_12px_28px_rgba(135,62,255,0.22)] dark:drop-shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
            />
          </motion.div>

          {/* Identity + Subtitle */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06 }}
            className="mt-4 max-w-md mx-auto"
          >
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-brand-violet">
              Hello, I am
            </p>
            <h1 className="mt-1 text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-[1.12]">
              Pamilerin Ajagbe
            </h1>
            <p className="mt-2.5 text-[13px] sm:text-sm text-zinc-400 leading-relaxed max-w-[330px] sm:max-w-sm mx-auto">
              {PROFILE.heroSubtitle}
            </p>

            {/* Sleek Horizontal Role Pills */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              {HERO_ROLES.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium text-zinc-200 bg-white/[0.05] border border-white/10"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-violet shrink-0" />
                  {role}
                </span>
              ))}
            </div>

            {/* Primary Mobile CTAs */}
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <a
                href="/#contact"
                className="btn-template-cta inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold text-white min-h-[42px]"
              >
                Contact Me
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={PROFILE.resumePath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium text-white bg-white/[0.05] hover:bg-white/10 border border-white/12 min-h-[42px] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-brand-violet" />
                Resume
              </a>
            </div>

            {/* Properly Spaced Mobile Social Links */}
            <div className="mt-4 flex items-center justify-center gap-3">
              <a
                href={PROFILE.socials[0].href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/20 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] transition-all"
              >
                <Github className="w-4 h-4" />
              </a>
              <a
                href={PROFILE.socials[1].href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/20 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] transition-all"
              >
                <Linkedin className="w-4 h-4" />
              </a>
              <a
                href={PROFILE.socials[2].href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (Twitter)"
                className="w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/20 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] transition-all"
              >
                <Twitter className="w-4 h-4" />
              </a>
            </div>
          </motion.div>
        </div>

        {/* Desktop (>= lg): Exact 3-Zone Composition matching template.png */}
        <div className="hidden lg:grid lg:grid-cols-12 items-end gap-4 min-h-[500px]">
          {/* Left Zone: "Hello," + subtitle + circuit-connected roles */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-4 flex flex-col justify-between h-full py-4 lg:py-10 order-2 lg:order-1"
          >
            <div>
              <div className="flex items-center gap-4">
                <h1 className="text-5xl sm:text-6xl font-semibold tracking-tight text-white">
                  Hello,
                </h1>
                <span className="hidden lg:block h-px flex-1 bg-gradient-to-r from-[#171717]/30 dark:from-white/50 to-transparent mt-2" />
              </div>
              <p className="mt-4 text-sm text-zinc-400 leading-relaxed max-w-[270px]">
                {PROFILE.heroSubtitle}
              </p>
            </div>

            {/* 3 Stacked Role Labels with angled circuit lines & glowing dots */}
            <div className="mt-10 lg:mt-16 space-y-5 max-w-[260px]">
              {HERO_ROLES.map((role, idx) => (
                <div key={role} className="group">
                  <span className="block text-sm font-medium text-zinc-200 tracking-tight mb-1.5">
                    {role}
                  </span>
                  <div className="flex items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#873EFF] dark:bg-white/80 shrink-0" />
                    <span
                      className="h-px bg-gradient-to-r from-[#171717]/35 via-[#171717]/15 dark:from-white/45 dark:via-white/25 to-transparent"
                      style={{ width: `${175 - idx * 14}px` }}
                    />
                    <span className="w-2.5 h-px bg-[#171717]/30 dark:bg-white/40 -rotate-45 origin-left" />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Center Zone: Transparent Portrait Cutout directly on hero background & wave */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08 }}
            className="lg:col-span-4 flex justify-center items-end order-1 lg:order-2 self-end"
          >
            <img
              src="/sholly-cutout.png"
              alt="Pamilerin Ajagbe — Cybersecurity Engineer and Software Developer"
              className="w-auto h-[340px] sm:h-[400px] lg:h-[470px] max-w-full object-contain object-bottom block select-none drop-shadow-[0_14px_30px_rgba(135,62,255,0.18)] dark:drop-shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            />
          </motion.div>

          {/* Right Zone: Circuit-connected Social Nodes + "I am / Japarmy / Sholly" */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="lg:col-span-4 flex flex-col justify-between h-full py-4 lg:py-10 order-3"
          >
            {/* Stepped Social Nodes */}
            <div className="flex lg:flex-col items-center lg:items-end gap-4 lg:gap-0 lg:pr-2">
              <div className="relative flex items-center lg:block lg:w-full lg:h-[145px]">
                <svg
                  viewBox="0 0 260 140"
                  fill="none"
                  className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none text-[#171717]/25 dark:text-white/30"
                  aria-hidden="true"
                >
                  <path
                    d="M12 24 H 78 L 106 58 H 168 L 196 92 H 248"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                  <circle cx="12" cy="24" r="2.5" fill="currentColor" />
                </svg>

                <a
                  href={PROFILE.socials[0].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                  className="lg:absolute lg:left-[56px] lg:top-[4px] w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/25 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] hover:bg-[#873EFF]/10 dark:hover:bg-brand-purple/25 transition-all"
                >
                  <Github className="w-4 h-4" />
                </a>

                <a
                  href={PROFILE.socials[1].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  className="lg:absolute lg:left-[124px] lg:top-[38px] w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/25 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] hover:bg-[#873EFF]/10 dark:hover:bg-brand-purple/25 transition-all"
                >
                  <Linkedin className="w-4 h-4" />
                </a>

                <a
                  href={PROFILE.socials[2].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X (Twitter)"
                  className="lg:absolute lg:left-[196px] lg:top-[72px] w-10 h-10 rounded-xl bg-white dark:bg-[#15151C]/95 border border-[#EAEAEA] dark:border-white/25 shadow-sm flex items-center justify-center text-[#171717] dark:text-white hover:border-[#873EFF] hover:bg-[#873EFF]/10 dark:hover:bg-brand-purple/25 transition-all"
                >
                  <Twitter className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Large 3-line Identity Block */}
            <div className="mt-8 lg:mt-auto lg:pl-8 text-left">
              <p className="text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight text-white">
                <span className="block text-zinc-200">I am</span>
                <span className="block">Pamilerin</span>
                <span className="block">Ajagbe</span>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
      {/* Subtle seamless bottom transition into page background */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#F5F3F8] dark:from-[#0B0B0F] to-transparent"
        aria-hidden="true"
      />
    </section>
  );
}
