import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Layers,
  Cpu,
  CheckCircle,
  Github,
  ExternalLink,
  X,
  Activity,
  MailWarning,
  Radar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { fetchProjects } from '../lib/api';
import { FALLBACK_PROJECTS, PROFILE } from '../data/portfolioData';
import type { ProjectItem } from '../types';

export default function ProjectsSection() {
  const [projects, setProjects] = useState<ProjectItem[]>(FALLBACK_PROJECTS);
  const [selected, setSelected] = useState<ProjectItem | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'architecture' | 'stride'>('overview');
  const [mobileSlide, setMobileSlide] = useState(0);
  const mobileCarouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchProjects()
      .then((list) => {
        if (list.length > 0) setProjects(list);
      })
      .catch(() => {
        // Keep verified fallback projects if API is offline
      });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const primary = projects[0] || FALLBACK_PROJECTS[0];
  const secondary = projects[1] || FALLBACK_PROJECTS[1];
  const tertiary = projects[2] || FALLBACK_PROJECTS[2];

  const openModal = (project: ProjectItem) => {
    setSelected(project);
    setActiveTab('overview');
  };

  const featuredList = [primary, tertiary, secondary];

  const handleMobileScroll = () => {
    const el = mobileCarouselRef.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    if (!first) return;
    const step = first.offsetWidth + 14;
    const idx = Math.round(el.scrollLeft / step);
    setMobileSlide(Math.max(0, Math.min(featuredList.length - 1, idx)));
  };

  const scrollToProject = (idx: number) => {
    const el = mobileCarouselRef.current;
    if (!el) return;
    const target = el.children[idx] as HTMLElement | undefined;
    if (!target) return;
    el.scrollTo({ left: target.offsetLeft - 16, behavior: 'smooth' });
    setMobileSlide(idx);
  };

  return (
    <section id="projects" className="py-10 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center mb-7 sm:mb-12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white">
            My Recent Project
          </h2>
          <p className="md:hidden text-xs text-zinc-400 mt-1.5">
            Swipe to explore projects or tap any card to inspect its STRIDE threat model.
          </p>
        </motion.div>

        {/* Mobile (< md): Compact Horizontal Swipeable Carousel */}
        <div className="md:hidden space-y-4">
          <div
            ref={mobileCarouselRef}
            onScroll={handleMobileScroll}
            className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 no-scrollbar"
            aria-label="Recent security projects"
          >
            {featuredList.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => openModal(proj)}
                className="w-[84vw] max-w-[320px] shrink-0 snap-start text-left surface-deep rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-brand-purple/40 transition-all"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-brand-violet">
                    <Shield className="w-3.5 h-3.5" />
                    {proj.category || 'Cybersecurity'}
                  </span>
                  <h3 className="text-base font-semibold text-white mt-2 leading-snug line-clamp-2">
                    {proj.title}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-2 leading-relaxed line-clamp-3">
                    {proj.description}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.tags.slice(0, 3).map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-zinc-300 bg-white/[0.04] border border-white/10"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="inline-block text-xs font-medium text-brand-violet">
                    Inspect Architecture &amp; STRIDE &rarr;
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Mobile Pagination Dots & Arrows */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {featuredList.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => scrollToProject(idx)}
                  aria-label={`View project ${idx + 1} of ${featuredList.length}`}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    mobileSlide === idx
                      ? 'w-6 bg-brand-violet'
                      : 'w-1.5 bg-zinc-400/40 dark:bg-white/20'
                  }`}
                />
              ))}
              <span className="ml-2 text-[11px] text-zinc-500 font-mono">
                {mobileSlide + 1}/{featuredList.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollToProject(Math.max(0, mobileSlide - 1))}
                disabled={mobileSlide === 0}
                aria-label="Previous project"
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-zinc-300 disabled:opacity-35 hover:border-brand-violet/50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToProject(Math.min(featuredList.length - 1, mobileSlide + 1))}
                disabled={mobileSlide === featuredList.length - 1}
                aria-label="Next project"
                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-zinc-300 disabled:opacity-35 hover:border-brand-violet/50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <a
            href={PROFILE.socials[0].href}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-template-cta block w-full py-3 rounded-full text-center text-xs font-semibold text-white tracking-wide"
          >
            View More on GitHub
          </a>
        </div>

        {/* Tablet & Desktop (>= md): Asymmetric Bento Grid preserved intact */}
        <div className="hidden md:block space-y-5">
          {/* Top Row: 4-col bold headline card + 8-col wide visual showcase card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-4 surface-deep rounded-3xl p-7 sm:p-8 flex flex-col justify-between min-h-[210px]"
            >
              <h3 className="text-2xl sm:text-[1.7rem] font-semibold leading-snug text-white">
                Innovative
                <br />
                Security Solutions
                <br />
                Delivered
              </h3>
              <p className="mt-4 text-xs text-zinc-400 leading-relaxed">
                Click any project card to inspect full system architecture and STRIDE threat models.
              </p>
            </motion.div>

            {/* Wide showcase card (IoT Threat Response Platform - SOC) */}
            <motion.button
              type="button"
              onClick={() => openModal(tertiary)}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="lg:col-span-8 text-left group surface-deep rounded-3xl p-6 sm:p-7 overflow-hidden relative hover:border-brand-purple/40 transition-all min-h-[210px] flex flex-col justify-between"
            >
              <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-brand-purple/20 blur-[90px] pointer-events-none" />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-brand-violet">
                    <Radar className="w-3.5 h-3.5" />
                    Network Security &amp; DFIR
                  </span>
                  <h3 className="text-xl sm:text-2xl font-semibold text-white mt-2 group-hover:text-brand-violet transition-colors">
                    {tertiary.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-2 max-w-xl leading-relaxed">
                    {tertiary.description}
                  </p>
                </div>

                {/* Stylized 3-card telemetry preview echoing template.png's angled panels */}
                <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                  {['PF_RING', 'Mirai Tap', '1.2s Isolate'].map((badge, i) => (
                    <div
                      key={badge}
                      className={`w-24 h-28 rounded-2xl border p-3 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-y-1 ${
                        i === 1
                          ? 'bg-gradient-to-b from-brand-purple/30 to-obsidian-950 border-brand-violet/40 -rotate-3'
                          : 'bg-obsidian-850 border-white/10 rotate-3'
                      }`}
                    >
                      <Activity className="w-4 h-4 text-brand-violet" />
                      <span className="text-[11px] font-mono text-zinc-200 leading-tight">
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {tertiary.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-full text-[11px] font-mono text-zinc-300 bg-white/[0.04] border border-white/10"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <span className="text-xs font-medium text-brand-violet">
                  Inspect Threat Model &rarr;
                </span>
              </div>
            </motion.button>
          </div>

          {/* Bottom Row: 7-col Large Featured Card + 5-col Secondary Preview Card & Full-width CTA Pill */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Large Featured Project Card (AI Malware Detection System) */}
            <motion.button
              type="button"
              onClick={() => openModal(primary)}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 text-left group surface-deep rounded-3xl p-6 sm:p-7 hover:border-brand-purple/40 transition-all flex flex-col justify-between"
            >
              {/* Theme-aware Purple UI Dashboard Mockup */}
              <div className="rounded-2xl bg-gradient-to-br from-[#F4EEFF] via-[#FAF8FF] to-[#FFF6F0] dark:from-[#2E1065] dark:via-[#171126] dark:to-[#0B0B10] border border-[#873EFF]/25 dark:border-brand-purple/30 p-5 mb-6 overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#3F3F46] dark:text-zinc-300 mb-4">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-brand-violet" />
                    malware_classifier.py
                  </span>
                  <span className="px-2 py-0.5 rounded bg-brand-purple/15 dark:bg-brand-purple/25 text-brand-violet font-semibold">
                    97.4% Accuracy
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white dark:bg-black/50 border border-[#EAEAEA] dark:border-white/10 p-3 shadow-sm dark:shadow-none">
                    <span className="block text-[10px] text-[#666666] dark:text-zinc-400">PE Features</span>
                    <span className="text-base font-semibold text-[#171717] dark:text-white">50+</span>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-black/50 border border-[#EAEAEA] dark:border-white/10 p-3 shadow-sm dark:shadow-none">
                    <span className="block text-[10px] text-[#666666] dark:text-zinc-400">Classifier</span>
                    <span className="text-base font-semibold text-brand-violet">Ensemble RF</span>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-black/50 border border-[#EAEAEA] dark:border-white/10 p-3 shadow-sm dark:shadow-none">
                    <span className="block text-[10px] text-[#666666] dark:text-zinc-400">Sandbox</span>
                    <span className="text-base font-semibold text-[#171717] dark:text-white">Docker</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white group-hover:text-brand-violet transition-colors">
                  {primary.title}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 leading-relaxed">
                  {primary.description}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {primary.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-1 rounded-full text-[11px] font-mono text-zinc-300 bg-white/[0.04] border border-white/10"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-medium text-brand-violet">
                    Inspect Threat Model &rarr;
                  </span>
                </div>
              </div>
            </motion.button>

            {/* Right Column: Secondary Card with circular "View" badge + full-width gradient "View More" pill */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <motion.button
                type="button"
                onClick={() => openModal(secondary)}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="flex-1 text-left group surface-deep rounded-3xl p-6 relative overflow-hidden hover:border-brand-purple/40 transition-all flex flex-col justify-between"
              >
                {/* Laptop-style Dark Preview Panel */}
                <div className="rounded-2xl bg-[#F8F8FA] dark:bg-[#111116] border border-white/10 p-5 relative mb-5">
                  <div className="flex items-center gap-1.5 mb-3">
                    <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-white/20" />
                    <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-white/20" />
                    <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-white/20" />
                  </div>
                  <div className="flex items-center gap-2 text-brand-violet text-xs font-mono mb-2">
                    <MailWarning className="w-4 h-4" />
                    SPF / DKIM / DMARC Engine
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {secondary.title}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                    {secondary.description}
                  </p>

                  {/* Circular "View" overlay badge */}
                  <span className="absolute right-4 top-4 w-11 h-11 rounded-full bg-white dark:bg-[#111116]/90 border border-[#EAEAEA] dark:border-white/20 text-[11px] font-medium text-[#171717] dark:text-white flex items-center justify-center shadow-md group-hover:scale-110 group-hover:border-brand-violet transition-all">
                    View
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {secondary.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-full text-[11px] font-mono text-zinc-300 bg-white/[0.04] border border-white/10"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </motion.button>

              {/* Signature Full-Width Purple-to-Peach "View More" Pill Button */}
              <a
                href={PROFILE.socials[0].href}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-template-cta w-full py-3.5 rounded-full text-center text-sm font-semibold text-white tracking-wide"
              >
                View More on GitHub
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Architecture & STRIDE Threat Model Modal */}
      <AnimatePresence>
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative z-10 w-full max-w-2xl bg-obsidian-900 border border-white/15 rounded-3xl overflow-hidden flex flex-col max-h-[86vh] shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 bg-obsidian-950 border-b border-white/10">
                <div className="flex items-center gap-2 text-xs font-mono text-brand-violet">
                  <Shield className="w-4 h-4" />
                  <span>threat_model_inspector</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                <div>
                  <h3 className="text-2xl font-semibold text-white">{selected.title}</h3>
                  <p className="text-sm text-zinc-400 mt-1.5">{selected.description}</p>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 border-b border-white/10 text-xs font-mono">
                  {(
                    [
                      { id: 'overview', label: 'Overview', icon: CheckCircle },
                      { id: 'architecture', label: 'Architecture', icon: Layers },
                      { id: 'stride', label: 'STRIDE Modeling', icon: Cpu },
                    ] as const
                  ).map((tab) => {
                    const TabIcon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition-colors ${
                          activeTab === tab.id
                            ? 'border-brand-violet text-brand-violet font-semibold'
                            : 'border-transparent text-zinc-400 hover:text-white'
                        }`}
                      >
                        <TabIcon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {activeTab === 'overview' && (
                  <ul className="space-y-3">
                    {selected.highlights.map((item) => (
                      <li key={item} className="text-sm text-zinc-300 flex items-start gap-2.5">
                        <span className="text-brand-violet mt-1">&bull;</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeTab === 'architecture' && (
                  <p className="text-sm text-zinc-300 leading-relaxed bg-obsidian-950 p-5 rounded-2xl border border-white/10">
                    {selected.architecture}
                  </p>
                )}

                {activeTab === 'stride' && (
                  <div className="space-y-3.5">
                    {selected.strideThreats.map((item) => (
                      <div
                        key={item.category}
                        className="p-4 rounded-2xl bg-obsidian-950 border border-white/10 space-y-1.5"
                      >
                        <span className="inline-block text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded bg-brand-purple/20 text-brand-violet border border-brand-purple/30">
                          {item.category}
                        </span>
                        <p className="text-xs text-zinc-400">
                          <strong className="text-zinc-200">Threat:</strong> {item.threat}
                        </p>
                        <p className="text-xs text-zinc-300">
                          <strong className="text-brand-amber">Mitigation:</strong> {item.mitigation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 px-6 py-4 bg-obsidian-950 border-t border-white/10">
                <a
                  href={selected.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-semibold text-white bg-white/5 hover:bg-white/10 border border-white/15 transition-colors"
                >
                  <Github className="w-4 h-4" />
                  Inspect Codebase
                </a>
                <a
                  href={selected.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 btn-template-cta inline-flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-semibold text-white"
                >
                  <ExternalLink className="w-4 h-4" />
                  View Repository
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
