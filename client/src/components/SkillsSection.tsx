import { motion } from 'framer-motion';
import { Shield, Code2, Cloud, Cpu } from 'lucide-react';
import { SKILL_CARDS } from '../data/portfolioData';

export default function SkillsSection() {
  const iconMap = [Shield, Code2, Cloud, Cpu];

  return (
    <section id="skills" className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            My Skills and Development
          </h2>
        </motion.div>

        {/* Exact 4-column equal card grid from template.png */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SKILL_CARDS.map((card, idx) => {
            const Icon = iconMap[idx % iconMap.length];
            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`rounded-2xl p-6 min-h-[210px] flex flex-col justify-between transition-all duration-300 hover:border-brand-purple/40 ${
                  card.featured ? 'surface-card-purple' : 'surface-card'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-brand-violet">
                  <Icon className="w-5 h-5" />
                </div>

                <div className="mt-6">
                  <h3 className="text-base font-semibold text-white mb-2">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-zinc-400 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
