import { useState } from 'react';
import { motion } from 'framer-motion';
import { Terminal, ShieldCheck, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { ENGINEERING_HIGHLIGHTS } from '../data/portfolioData';

export default function EngineeringHighlights() {
  const icons = [ShieldCheck, Terminal, BookOpen];
  const [showAllMobile, setShowAllMobile] = useState(false);

  return (
    <section id="highlights" className="py-10 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center mb-7 sm:mb-12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white">
            Engineering Success Stories
          </h2>
        </motion.div>

        <div className="space-y-6 sm:space-y-8">
          {ENGINEERING_HIGHLIGHTS.map((item, idx) => {
            const Icon = icons[idx % icons.length];
            const hiddenOnMobile = !showAllMobile && idx > 0;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`pb-6 sm:pb-8 border-b border-white/[0.08] last:border-b-0 ${
                  hiddenOnMobile ? 'hidden md:block' : 'block'
                }`}
              >
                {/* Header Row: Title + Subtitle on Left, Pill Tags on Right */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 mb-4 sm:mb-5">
                  <div>
                    <h3 className="text-base sm:text-xl font-medium text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5 sm:mt-1">{item.subtitle}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium text-zinc-300 bg-obsidian-800 border border-white/10"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Split Preview + Impact Description */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-center">
                  <div className="md:col-span-5">
                    <div className="surface-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-brand-purple/15 border border-brand-purple/30 flex items-center justify-center text-brand-violet shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="block text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                            Verified Outcome
                          </span>
                          <span className="text-sm sm:text-lg font-semibold text-white">
                            {item.metric}
                          </span>
                        </div>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-brand-violet shadow-[0_0_12px_#A855F7] shrink-0" />
                    </div>
                  </div>
                  <div className="md:col-span-7">
                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Mobile Expand / Collapse Toggle (keeps all 3 stories accessible without excessive initial scroll) */}
        {ENGINEERING_HIGHLIGHTS.length > 1 && (
          <div className="mt-4 flex justify-center md:hidden">
            <button
              type="button"
              onClick={() => setShowAllMobile((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-brand-violet bg-brand-purple/10 border border-brand-purple/30 hover:bg-brand-purple/20 transition-colors"
            >
              {showAllMobile ? (
                <>
                  Show Less
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Explore All {ENGINEERING_HIGHLIGHTS.length} Success Stories
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
