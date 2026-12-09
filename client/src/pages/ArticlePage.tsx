import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, Eye, Share2, Loader2 } from 'lucide-react';
import {
  fetchBlogPostBySlug,
  incrementBlogPostViews,
  resolveAssetUrl,
  subscribeNewsletter,
} from '../lib/api';
import type { BlogPost } from '../types';

export default function ArticlePage() {
  const { slug = '' } = useParams();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [progress, setProgress] = useState(0);

  // Inline newsletter form state
  const [subEmail, setSubEmail] = useState('');
  const [subLoading, setSubLoading] = useState(false);
  const [subFeedback, setSubFeedback] = useState<{ type: 'idle' | 'ok' | 'err'; text: string }>({
    type: 'idle',
    text: '',
  });

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    window.scrollTo(0, 0);

    fetchBlogPostBySlug(slug)
      .then(async (data) => {
        let views = data.post.views || 0;
        const viewKey = `viewed-${slug}`;
        if (!localStorage.getItem(viewKey)) {
          const updated = await incrementBlogPostViews(slug);
          if (updated !== null) {
            localStorage.setItem(viewKey, '1');
            views = updated;
          }
        }
        setPost({ ...data.post, views });
        setRelated(data.related || []);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return setProgress(0);
      setProgress(Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleShare = () => {
    if (!post) return;
    if (navigator.share) {
      navigator.share({ title: post.title, text: post.excerpt, url: window.location.href }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
  };

  const handleInlineSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubLoading(true);
    setSubFeedback({ type: 'idle', text: '' });
    try {
      const res = await subscribeNewsletter(subEmail.trim());
      setSubFeedback({ type: 'ok', text: res.message });
      if (res.status !== 'active') setSubEmail('');
    } catch (err) {
      setSubFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Subscription failed.',
      });
    } finally {
      setSubLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen py-24 max-w-3xl mx-auto px-4">
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-3/4 bg-white/10 rounded-xl" />
          <div className="h-4 w-1/2 bg-white/5 rounded" />
          <div className="h-72 bg-white/5 rounded-3xl mt-6" />
        </div>
      </main>
    );
  }

  if (notFound || !post) {
    return (
      <main className="min-h-screen py-28 max-w-xl mx-auto px-4 text-center">
        <div className="surface-deep rounded-3xl p-10 space-y-4">
          <h1 className="text-2xl font-semibold text-white">Article Not Found</h1>
          <p className="text-sm text-zinc-400">
            This article may have been moved or is not currently published.
          </p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Blog
          </Link>
        </div>
      </main>
    );
  }

  const formattedDate = new Date(post.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <>
      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 z-[60] bg-transparent">
        <div
          className="h-full bg-cta-gradient transition-all duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>

      <main className="min-h-screen py-14 sm:py-20">
        <article className="max-w-3xl mx-auto px-4 sm:px-6">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-violet hover:text-white transition-colors mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Blog
          </Link>

          <span className="block text-xs font-mono uppercase tracking-wider text-brand-violet mb-3">
            {post.category}
          </span>

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-tight mb-5">
            {post.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-white/10 text-xs text-zinc-400">
            <div className="flex flex-wrap items-center gap-3">
              <span>{formattedDate}</span>
              <span>&bull;</span>
              <span>{post.reading_time} min read</span>
              <span>&bull;</span>
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {post.views} views
              </span>
            </div>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
          </div>

          {post.cover_image && (
            <div className="rounded-3xl overflow-hidden mb-10 border border-white/10">
              <img
                src={resolveAssetUrl(post.cover_image) || ''}
                alt={post.title}
                className="w-full max-h-[420px] object-cover"
              />
            </div>
          )}

          <div className="prose prose-invert prose-lg max-w-none prose-headings:font-semibold prose-a:text-brand-violet prose-code:text-brand-amber prose-pre:bg-obsidian-950 prose-pre:border prose-pre:border-white/10">
            <ReactMarkdown
              components={{
                img: ({ src, ...props }) => (
                  <img
                    {...props}
                    src={resolveAssetUrl(src) || ''}
                    className="rounded-2xl max-w-full h-auto my-8 mx-auto border border-white/10"
                  />
                ),
              }}
            >
              {post.content.replace(/!\s+\[/g, '![').replace(/\]\s+\(/g, '](')}
            </ReactMarkdown>
          </div>

          {/* Inline Newsletter Card */}
          <div className="mt-14 surface-card-purple rounded-3xl p-7 sm:p-8">
            <h2 className="text-xl font-semibold text-white">Stay Updated</h2>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 mb-5">
              Receive new cybersecurity articles, DFIR notes, and software engineering insights
              directly in your inbox.
            </p>
            <form onSubmit={handleInlineSubscribe} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 px-4 py-2.5 rounded-full bg-white text-[#171717] border border-[#EAEAEA] dark:border-transparent placeholder:text-zinc-500 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-violet"
              />
              <button
                type="submit"
                disabled={subLoading}
                className="btn-template-cta px-6 py-2.5 rounded-full text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                {subLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Subscribe
              </button>
            </form>
            {subFeedback.type !== 'idle' && (
              <p
                className={`mt-3 text-xs ${
                  subFeedback.type === 'ok' ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {subFeedback.text}
              </p>
            )}
          </div>

          {/* Related Articles */}
          {related.length > 0 && (
            <section className="mt-14 pt-10 border-t border-white/10">
              <h2 className="text-xl font-semibold text-white mb-6">Related Articles</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/blog/${item.slug}`}
                    className="surface-deep rounded-2xl p-5 hover:border-brand-purple/40 transition-all"
                  >
                    <span className="text-[10px] font-mono uppercase text-brand-violet">
                      {item.category}
                    </span>
                    <h3 className="text-sm font-semibold text-white mt-2 line-clamp-2">
                      {item.title}
                    </h3>
                    <span className="block mt-3 text-[11px] text-zinc-500 font-mono">
                      {item.reading_time} min read
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>
    </>
  );
}
