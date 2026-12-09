import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { resolveAssetUrl } from '../lib/api';

interface BlogCoverImageProps {
  src: string | null | undefined;
  alt: string;
  category: string;
  className?: string;
}

export default function BlogCoverImage({
  src,
  alt,
  category,
  className = 'aspect-[16/10] w-full',
}: BlogCoverImageProps) {
  const resolvedSrc = resolveAssetUrl(src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-brand-purple/20 via-obsidian-850 to-obsidian-950 border-b border-white/[0.06] flex flex-col items-center justify-center gap-2 px-4 text-center`}
      >
        <div className="w-9 h-9 rounded-xl bg-brand-purple/15 border border-brand-purple/30 flex items-center justify-center text-brand-violet">
          <BookOpen className="w-4 h-4" />
        </div>
        <span className="px-3 py-0.5 rounded-full text-[11px] font-mono text-brand-violet bg-brand-purple/15 border border-brand-purple/30">
          {category}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${className} relative overflow-hidden border-b border-white/[0.06] bg-obsidian-850`}
    >
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-obsidian-850 via-obsidian-800 to-obsidian-850"
          aria-hidden="true"
        />
      )}
      <img
        src={resolvedSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          console.warn(`[BlogCoverImage] Failed to load article cover image: ${resolvedSrc}`);
          setFailed(true);
        }}
        className={`w-full h-full object-cover group-hover:scale-105 transition-all duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
