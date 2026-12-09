import { motion } from 'framer-motion';
import { ShieldAlert, Code2, Microscope, CloudCog } from 'lucide-react';
import { SERVICES } from '../data/portfolioData';

export default function ServicesSection() {
  const icons = [ShieldAlert, Code2, Microscope, CloudCog];

  return (
    <section id="services" className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Split Header matching "Custom IT Solutions Tailored to Your Needs" in template.png */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end mb-12"
        >
          <div className="md:col-span-7">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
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

        {/* Exact 2x2 Services Grid matching template.png */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SERVICES.map((service, idx) => {
            const Icon = icons[idx % icons.length];
            return (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`rounded-2xl p-6 sm:p-7 transition-all duration-300 hover:border-brand-purple/40 ${
                  service.featured ? 'surface-card-purple' : 'surface-card'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-brand-violet shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-semibold text-white mb-3">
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
      </div>
    </section>
  );
}
