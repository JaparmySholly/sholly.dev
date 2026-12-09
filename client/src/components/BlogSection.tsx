import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { fetchPublishedPosts, resolveAssetUrl } from '../lib/api';
import type { BlogPost } from '../types';

export default function BlogSection() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPublishedPosts({ limit: 3 })
      .then(setPosts)
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <section id="blog" className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
        >
          <div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Insights &amp; Technical Writing
            </h2>
            <p className="text-sm text-zinc-400 mt-2">
              Articles on cybersecurity, DFIR, malware analysis, and secure software development.
            </p>
          </div>
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-violet hover:text-white transition-colors shrink-0"
          >
            View All Articles
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="surface-deep rounded-3xl p-6 animate-pulse space-y-4">
                <div className="h-36 rounded-2xl bg-white/5" />
                <div className="h-4 w-24 rounded bg-white/10" />
                <div className="h-5 w-3/4 rounded bg-white/10" />
                <div className="h-3 w-full rounded bg-white/5" />
              </div>
            ))}
          </div>
        ) : posts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                  {post.cover_image ? (
                    <div className="h-44 w-full overflow-hidden border-b border-white/[0.06]">
                      <img
                        src={resolveAssetUrl(post.cover_image) || ''}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  ) : (
                    <div className="h-44 w-full bg-gradient-to-br from-brand-purple/20 via-obsidian-850 to-obsidian-950 border-b border-white/[0.06] flex items-center justify-center">
                      <span className="px-3 py-1 rounded-full text-[11px] font-mono text-brand-violet bg-brand-purple/15 border border-brand-purple/30">
                        {post.category}
                      </span>
                    </div>
                  )}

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
