import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchPublishedPosts } from '../lib/api';
import BlogCoverImage from './BlogCoverImage';
import type { BlogPost } from '../types';

export default function BlogSection() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchPublishedPosts({ limit: 3 })
      .then(setPosts)
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || posts.length === 0) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    if (!firstCard) return;
    const step = firstCard.offsetWidth + 14; // card width + gap-3.5
    const idx = Math.round(el.scrollLeft / step);
    setActiveSlide(Math.max(0, Math.min(posts.length - 1, idx)));
  };

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const target = el.children[idx] as HTMLElement | undefined;
    if (!target) return;
    el.scrollTo({ left: target.offsetLeft - 16, behavior: 'smooth' });
    setActiveSlide(idx);
  };

  return (
    <section id="blog" className="py-12 sm:py-16 md:py-20 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-10"
        >
          <div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white">
              Insights &amp; Technical Writing
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 sm:mt-2 max-w-xl">
              Articles on cybersecurity, DFIR, malware analysis, and secure software development.
            </p>
          </div>
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-violet hover:text-white transition-colors shrink-0 self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-brand-purple/10 border border-brand-purple/25 sm:bg-transparent sm:border-0 sm:p-0"
          >
            View All Articles
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`surface-deep rounded-3xl p-5 sm:p-6 animate-pulse space-y-4 ${
                  idx > 0 ? 'hidden md:block' : ''
                }`}
              >
                <div className="aspect-[16/10] rounded-2xl bg-white/5" />
                <div className="h-4 w-24 rounded bg-white/10" />
                <div className="h-5 w-3/4 rounded bg-white/10" />
                <div className="h-3 w-full rounded bg-white/5" />
              </div>
            ))}
          </div>
        ) : posts.length > 0 ? (
          <>
            {/* Mobile (< md): Compact Horizontal Swipeable Carousel with Peek Cue */}
            <div className="md:hidden">
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 no-scrollbar"
                aria-label="Recent technical articles"
              >
                {posts.map((post) => (
                  <div
                    key={post.id}
                    className="w-[82vw] max-w-[310px] shrink-0 snap-start"
                  >
                    <Link
                      to={`/blog/${post.slug}`}
                      className="group surface-deep rounded-2xl overflow-hidden flex flex-col h-full hover:border-brand-purple/40 transition-all"
                    >
                      <BlogCoverImage
                        src={post.cover_image}
                        alt={post.title}
                        category={post.category}
                        className="aspect-[16/9] w-full"
                      />

                      <div className="p-4 flex flex-col flex-1 justify-between">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-brand-violet">
                            {post.category}
                          </span>
                          <h3 className="text-[15px] font-semibold text-white mt-1.5 mb-1.5 group-hover:text-brand-violet transition-colors line-clamp-2 leading-snug">
                            {post.title}
                          </h3>
                          <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                            {post.excerpt}
                          </p>
                        </div>

                        <div className="mt-3.5 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
                          <span>{formatDate(post.created_at)}</span>
                          <span className="font-mono">{post.reading_time} min read</span>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>

              {/* Mobile Carousel Navigation & Pagination Indicator */}
              {posts.length > 1 && (
                <div className="mt-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Article slides">
                    {posts.map((post, idx) => (
                      <button
                        key={post.id}
                        type="button"
                        role="tab"
                        aria-selected={activeSlide === idx}
                        aria-label={`View article ${idx + 1} of ${posts.length}`}
                        onClick={() => scrollToSlide(idx)}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          activeSlide === idx
                            ? 'w-6 bg-brand-violet'
                            : 'w-1.5 bg-zinc-400/40 dark:bg-white/20'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-[11px] text-zinc-500 font-mono">
                      {activeSlide + 1}/{posts.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollToSlide(Math.max(0, activeSlide - 1))}
                      disabled={activeSlide === 0}
                      aria-label="Previous article"
                      className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-zinc-300 disabled:opacity-35 hover:border-brand-violet/50 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSlide(Math.min(posts.length - 1, activeSlide + 1))}
                      disabled={activeSlide === posts.length - 1}
                      aria-label="Next article"
                      className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-zinc-300 disabled:opacity-35 hover:border-brand-violet/50 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tablet & Desktop (>= md): Clean 3-Column Grid */}
            <div className="hidden md:grid md:grid-cols-3 gap-5">
              {posts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                >
                  <Link
                    to={`/blog/${post.slug}`}
                    className="group surface-deep rounded-3xl overflow-hidden flex flex-col h-full hover:border-brand-purple/40 transition-all"
                  >
                    <BlogCoverImage
                      src={post.cover_image}
                      alt={post.title}
                      category={post.category}
                      className="aspect-[16/10] w-full"
                    />

                    <div className="p-6 flex flex-col flex-1 justify-between">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-brand-violet">
                          {post.category}
                        </span>
                        <h3 className="text-lg font-semibold text-white mt-2 mb-2.5 group-hover:text-brand-violet transition-colors line-clamp-2">
                          {post.title}
                        </h3>
                        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>

                      <div className="mt-5 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
                        <span>{formatDate(post.created_at)}</span>
                        <span className="font-mono">{post.reading_time} min read</span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </>
        ) : (
          <div className="surface-deep rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-brand-purple/15 border border-brand-purple/30 flex items-center justify-center text-brand-violet shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Technical Insights &amp; Research Notes
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-xl">
                  Published articles will appear here automatically once your MySQL database is
                  connected and migrated. Subscribe below to be notified on every new release.
                </p>
              </div>
            </div>
            <Link
              to="/blog"
              className="btn-template-cta px-5 py-2.5 rounded-full text-xs font-semibold text-white shrink-0"
            >
              Explore Blog
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
