import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export type CounterStatus = 'loading' | 'ready' | 'unavailable';

interface CelebrationCounterProps {
  count: number | null;
  status: CounterStatus;
  reducedMotion: boolean;
  onRetry?: () => void;
}

const numberFormatter = new Intl.NumberFormat('en-US');

export default function CelebrationCounter({
  count,
  status,
  reducedMotion,
  onRetry,
}: CelebrationCounterProps) {
  const [displayedCount, setDisplayedCount] = useState<number>(count ?? 0);
  const prevCountRef = useRef<number>(0);

  useEffect(() => {
    if (count === null) return;

    if (reducedMotion) {
      prevCountRef.current = count;
      setDisplayedCount(count);
      return;
    }

    const from = prevCountRef.current;
    const to = count;
    if (from === to) {
      setDisplayedCount(to);
      return;
    }

    const durationMs = Math.min(1100, Math.max(450, Math.abs(to - from) * 40));
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      setDisplayedCount(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevCountRef.current = to;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [count, reducedMotion]);

  return (
    <motion.section
      aria-label="Celebration entry counter"
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.75, delay: reducedMotion ? 0 : 1.15 }}
      className="relative mt-10 w-full overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-[#08070d]/80 px-6 py-9 text-center backdrop-blur-sm sm:mt-12 sm:px-10 sm:py-11"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.09) 0%, transparent 65%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.34em] text-[#D4AF37]/90 sm:text-xs">
          WE&apos;VE WELCOMED 2027 TOGETHER
        </p>

        <div
          aria-hidden="true"
          className="my-4 h-px w-14 bg-gradient-to-r from-transparent via-[#D4AF37]/55 to-transparent"
        />

        {status === 'ready' && count !== null ? (
          <>
            <p
              data-testid="celebration-counter-value"
              className="font-serif text-5xl font-medium leading-none tracking-[0.04em] text-transparent bg-clip-text tabular-nums sm:text-6xl"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFF8E7 0%, #F0D58C 52%, #C69535 100%)',
              }}
            >
              {numberFormatter.format(displayedCount)}
            </p>
            <p className="mt-3 text-sm font-medium tracking-[0.04em] text-[#EDE5D5]/90 sm:text-base">
              People have entered the celebration.
            </p>
          </>
        ) : status === 'loading' ? (
          <div
            data-testid="celebration-counter-loading"
            aria-live="polite"
            className="flex flex-col items-center"
          >
            <div className="my-2 h-11 w-24 animate-pulse rounded-lg bg-[#D4AF37]/15" />
            <p className="mt-2 text-xs tracking-[0.14em] text-[#C6BBA6]/75">
              Loading live celebration count&hellip;
            </p>
          </div>
        ) : (
          <div
            data-testid="celebration-counter-unavailable"
            aria-live="polite"
            className="flex flex-col items-center"
          >
            <p className="text-sm font-medium tracking-[0.04em] text-[#E6C77A]/80">
              Live count temporarily unavailable
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2.5 inline-flex min-h-[36px] items-center rounded-full border border-[#D4AF37]/30 px-4 py-1 text-xs uppercase tracking-[0.16em] text-[#E6C77A] transition-colors hover:border-[#E6C77A]/65 hover:bg-[#D4AF37]/10"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <p className="mt-3 text-xs tracking-[0.1em] text-[#C6BBA6]/80 sm:text-sm">
          Thank you for being part of this moment.
        </p>
      </div>
    </motion.section>
  );
}
