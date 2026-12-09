import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Code2, Microscope, CloudCog, ChevronDown, ChevronUp } from 'lucide-react';
import { SERVICES } from '../data/portfolioData';

export default function ServicesSection() {
  const icons = [ShieldAlert, Code2, Microscope, CloudCog];
  const [showAllMobile, setShowAllMobile] = useState(false);

  return (
    <section id="services" className="py-10 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Split Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-6 items-end mb-7 sm:mb-12"
        >
          <div className="md:col-span-7">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white leading-tight">
              Custom Security &amp; IT Solutions
              <br />
              Tailored to Your Needs
            </h2>
          </div>
          <div className="md:col-span-5">
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Delivering practical cybersecurity engineering, secure software architecture, and
              automated defense solutions built for real-world reliability.
            </p>
          </div>
        </motion.div>

        {/* 2x2 Services Grid (compact 2-card preview on mobile with Show All toggle) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {SERVICES.map((service, idx) => {
            const Icon = icons[idx % icons.length];
            const hiddenOnMobile = !showAllMobile && idx >= 2;
            return (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`rounded-2xl p-5 sm:p-7 transition-all duration-300 hover:border-brand-purple/40 ${
                  service.featured ? 'surface-card-purple' : 'surface-card'
                } ${hiddenOnMobile ? 'hidden md:block' : 'block'}`}
              >
                <div className="flex items-start gap-3.5 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-brand-violet shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-semibold text-white mb-2 sm:mb-3">
                      {service.title}
                    </h3>
                    <ul className="space-y-1.5">
                      {service.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="text-xs sm:text-[13px] text-zinc-400 flex items-start gap-2"
                        >
                          <span className="text-zinc-500 mt-0.5">&bull;</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Mobile Expand / Collapse Toggle */}
        {SERVICES.length > 2 && (
          <div className="mt-5 flex justify-center md:hidden">
            <button
              type="button"
              onClick={() => setShowAllMobile((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-brand-violet bg-brand-purple/10 border border-brand-purple/30 hover:bg-brand-purple/20 transition-colors"
            >
              {showAllMobile ? (
                <>
                  Show Fewer Services
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  View All {SERVICES.length} Services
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
