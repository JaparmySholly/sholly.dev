import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { fetchBlogCategories, fetchPublishedPosts, resolveAssetUrl } from '../lib/api';
import type { BlogPost } from '../types';

export default function BlogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = searchParams.get('category') || 'All';
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBlogCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      fetchPublishedPosts({
        category: selectedCategory === 'All' ? undefined : selectedCategory,
        search: search.trim() || undefined,
      })
        .then(setPosts)
        .catch(() => setPosts([]))
        .finally(() => setLoading(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [selectedCategory, search]);

  const setCategory = (cat: string) => {
    if (cat === 'All') {
      setSearchParams({});
    } else {
      setSearchParams({ category: cat });
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <main className="min-h-screen py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
            Blog &amp; Insights
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 mt-3">
            Technical write-ups on cybersecurity engineering, DFIR, malware analysis, and secure
            software development.
          </p>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-10">
          <div className="flex flex-wrap justify-center md:justify-start gap-2">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  selectedCategory === cat
                    ? 'bg-brand-purple/25 text-white border-brand-violet'
                    : 'bg-obsidian-800 text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search articles..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-obsidian-850 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
            />
          </div>
        </div>

        {/* Posts Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((n) => (
              <div key={n} className="surface-deep rounded-3xl p-6 animate-pulse space-y-4">
                <div className="h-44 rounded-2xl bg-white/5" />
                <div className="h-4 w-24 bg-white/10 rounded" />
                <div className="h-5 w-3/4 bg-white/10 rounded" />
              </div>
            ))}
          </div>
        ) : posts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <Link
                key={post.id}
                to={`/blog/${post.slug}`}
                className="group surface-deep rounded-3xl overflow-hidden flex flex-col hover:border-brand-purple/40 transition-all"
              >
                {post.cover_image ? (
                  <div className="h-48 w-full overflow-hidden border-b border-white/[0.06]">
                    <img
                      src={resolveAssetUrl(post.cover_image) || ''}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                ) : (
                  <div className="h-48 w-full bg-gradient-to-br from-brand-purple/20 via-obsidian-850 to-obsidian-950 border-b border-white/[0.06] flex items-center justify-center">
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
                    <h2 className="text-lg font-semibold text-white mt-2 mb-2.5 group-hover:text-brand-violet transition-colors line-clamp-2">
                      {post.title}
                    </h2>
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
            ))}
          </div>
        ) : (
          <div className="surface-deep rounded-3xl p-12 text-center">
            <p className="text-zinc-400 text-sm">No published articles match your filter yet.</p>
          </div>
        )}
      </div>
    </main>
  );
}
