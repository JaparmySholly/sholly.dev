import { useEffect, useState } from 'react';
import { Star, MessageSquarePlus, ShieldCheck, ArrowDown } from 'lucide-react';
import { fetchApprovedTestimonials, resolveAssetUrl } from '../lib/api';
import TestimonialForm from '../components/TestimonialForm';
import type { PublicTestimonial } from '../types';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function TestimonialsPage() {
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const previousTitle = document.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    const previousDesc = metaDesc?.getAttribute('content') || '';

    document.title = 'Testimonials | Pamilerin Ajagbe — Cybersecurity & Software Engineering';
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Read verified client, student, and collaborator testimonials for Pamilerin Ajagbe, or submit a testimonial about working together.'
      );
    }

    if (!window.location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    return () => {
      document.title = previousTitle;
      if (metaDesc && previousDesc) {
        metaDesc.setAttribute('content', previousDesc);
      }
    };
  }, []);

  useEffect(() => {
    fetchApprovedTestimonials()
      .then((list) => setTestimonials(list))
      .catch(() => setTestimonials([]))
      .finally(() => setLoading(false));
  }, []);

  const ratedItems = testimonials.filter((t) => typeof t.rating === 'number' && t.rating > 0);
  const averageRating =
    ratedItems.length > 0
      ? (ratedItems.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedItems.length).toFixed(1)
      : null;

  return (
    <main className="min-h-screen py-12 sm:py-16 md:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        {/* Page Header */}
        <section className="text-center max-w-2xl mx-auto space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider text-brand-violet bg-brand-purple/15 border border-brand-purple/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Client &amp; Collaborator Feedback
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white">
            Testimonials
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Have we worked together on software engineering, cybersecurity, systems integration, or
            academic mentorship? I&apos;d genuinely appreciate hearing about your experience.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#leave-testimonial"
              className="btn-template-cta inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold text-white"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Leave a Testimonial
              <ArrowDown className="w-3.5 h-3.5" />
            </a>
            {averageRating && (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-zinc-300">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span className="font-semibold text-white">{averageRating}</span>
                <span className="text-zinc-400">
                  across {testimonials.length} verified{' '}
                  {testimonials.length === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Approved Public Testimonials Grid */}
        <section aria-label="Published testimonials">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2].map((n) => (
                <div key={n} className="surface-deep rounded-3xl p-6 animate-pulse space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-white/10" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-2/3 rounded bg-white/10" />
                      <div className="h-3 w-1/2 rounded bg-white/5" />
                    </div>
                  </div>
                  <div className="h-3 w-full rounded bg-white/10" />
                  <div className="h-3 w-5/6 rounded bg-white/5" />
                </div>
              ))}
            </div>
          ) : testimonials.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {testimonials.map((item) => (
                <article
                  key={item.id}
                  className="surface-deep rounded-3xl p-6 flex flex-col justify-between gap-5 hover:border-brand-purple/40 transition-colors"
                >
                  <div className="space-y-4">
                    {typeof item.rating === 'number' && item.rating > 0 && (
                      <div className="flex items-center gap-1" aria-label={`Rated ${item.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= item.rating!
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-zinc-600'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    <blockquote className="text-sm text-zinc-200 leading-relaxed">
                      &ldquo;{item.message}&rdquo;
                    </blockquote>
                  </div>

                  <div className="pt-4 border-t border-white/[0.06] flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-white/15 bg-brand-purple/20 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                      {item.imageUrl ? (
                        <img
                          src={resolveAssetUrl(item.imageUrl) || ''}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{getInitials(item.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{item.name}</p>
                      {(item.designation || item.organisation) && (
                        <p className="text-xs text-zinc-400 truncate">
                          {item.designation}
                          {item.designation && item.organisation ? ' · ' : ''}
                          {item.organisation}
                        </p>
                      )}
                      {item.collaborationType && (
                        <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono text-brand-violet bg-brand-purple/15 border border-brand-purple/30">
                          {item.collaborationType}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="surface-deep rounded-3xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
              <p className="text-sm text-zinc-300 leading-relaxed">
                Verified testimonials will appear here once reviewed and approved. Be the first to
                share your experience below.
              </p>
            </div>
          )}
        </section>

        {/* Inline Testimonial Submission Form */}
        <section id="leave-testimonial" className="scroll-mt-24">
          <div className="max-w-2xl mx-auto surface-deep rounded-[28px] p-6 sm:p-10 shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
            <div className="mb-6 space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Leave a Testimonial
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Share a brief note about our work together. All submissions are reviewed before
                publication, and your email address is never displayed publicly.
              </p>
            </div>

            <TestimonialForm idPrefix="page-t" />
          </div>
        </section>
      </div>
    </main>
  );
}
