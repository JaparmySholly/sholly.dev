import { motion } from 'framer-motion';
import { ArrowUpRight, Shield, Code2, Download } from 'lucide-react';
import { ABOUT_HIGHLIGHTS, PROFILE } from '../data/portfolioData';

export default function AboutSection() {
  const icons = [Code2, Shield];

  return (
    <section id="about" className="py-6 sm:py-10 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="surface-deep rounded-[24px] sm:rounded-[28px] p-5 sm:p-10 lg:p-12 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        >
          <div className="space-y-6 sm:space-y-8">
            {/* Top: Full-Width About Me Heading, Bio, Resume & Highlights */}
            <div className="space-y-3.5 sm:space-y-4">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                About Me
              </h2>
              <p
                lang="en"
                className="about-bio-justified text-[13.5px] sm:text-[15px] text-zinc-400 leading-[1.72] sm:leading-[1.78]"
              >
                {PROFILE.aboutBio}
              </p>
              <div className="pt-1.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
                <a
                  href={PROFILE.resumePath}
                  download="Pamilerin_Ajagbe_Resume.pdf"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-full text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors w-full sm:w-auto"
                >
                  <Download className="w-3.5 h-3.5 text-brand-violet" />
                  Download Resume (PDF)
                </a>
                <span className="text-xs text-zinc-500 text-center sm:text-left">
                  First-Class Cybersecurity Graduate &bull; Top 1% TryHackMe
                </span>
              </div>
            </div>

            {/* Bottom: 2 Feature Blocks Side by Side (50% / 50% on Tablet & Desktop, Stacked on Mobile) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {ABOUT_HIGHLIGHTS.map((item, idx) => {
                const Icon = icons[idx % icons.length];
                return (
                  <a
                    key={item.title}
                    href={item.href}
                    className="group flex items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white/[0.02] hover:bg-white/[0.045] border border-white/[0.06] hover:border-brand-purple/35 transition-all h-full"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-icon-gradient flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(124,58,237,0.35)]">
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <p className="text-xs sm:text-sm text-zinc-200 leading-snug">
                        {item.title}
                      </p>
                    </div>

                    <span className="w-10 h-10 rounded-full bg-[#171717] text-white preserve-white dark:bg-white dark:text-[#0B0B0F] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-4 h-4 stroke-[2.2]" />
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
