import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import FireworksCanvas, {
  type FireworksCanvasHandle,
} from '../components/newyear/FireworksCanvas';
import CelebrationCounter, {
  type CounterStatus,
} from '../components/newyear/CelebrationCounter';
import {
  newYearAudio,
  type AudioPlaybackState,
} from '../lib/newYearAudio';
import {
  fetchCelebrationCount,
  recordCelebrationEntryOnce,
} from '../lib/newYearCounter';

const SHARE_URL = 'https://japarmysholly.dev/new-year-2027';
const SHARE_TITLE = 'Happy New Year 2027 | Pamilerin Ajagbe';
const SHARE_TEXT =
  'Sending you warm wishes for a beautiful and successful 2027. Open your New Year greeting here:';
const PAGE_DESCRIPTION =
  'A special New Year celebration and heartfelt message from Pamilerin Ajagbe. Wishing you an extraordinary 2027.';

const GREETING_PARAGRAPHS = [
  'As we step into 2027, I want to take a moment to appreciate you.',
  'Every year brings its own experiences, lessons, challenges and victories. Through it all, the people we meet, the relationships we build and the moments we share make the journey meaningful.',
  'Thank you for being part of my journey, whether through friendship, collaboration, professional relationships, support or simply being there.',
  'As this new chapter begins, I wish you a year filled with good health, genuine happiness, peace of mind, new opportunities and remarkable achievements.',
  'May 2027 bring you closer to the things that matter most, open doors to exciting possibilities and give you countless reasons to smile.',
  "Here's to new beginnings, bigger dreams and beautiful moments ahead.",
];

export default function NewYear2027Page() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const canvasRef = useRef<FireworksCanvasHandle | null>(null);

  const [phase, setPhase] = useState<'opening' | 'entering' | 'revealed'>(
    'opening'
  );
  const [audioSupported] = useState(() => newYearAudio.isSupported());
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    newYearAudio.getState()
  );
  const [entryCount, setEntryCount] = useState<number | null>(null);
  const [counterStatus, setCounterStatus] = useState<CounterStatus>('loading');
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>(
    'idle'
  );
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const enterTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);
  const entryInFlightRef = useRef(false);

  const loadInitialCount = useCallback(async () => {
    setCounterStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'));
    const count = await fetchCelebrationCount();
    if (count !== null) {
      setEntryCount((prev) => (prev === null ? count : Math.max(prev, count)));
      setCounterStatus('ready');
    } else {
      setCounterStatus((prev) => (prev === 'ready' ? 'ready' : 'unavailable'));
    }
  }, []);

  // Subscribe to actual audio playback state and attempt autoplay immediately on page load
  useEffect(() => {
    const unsubscribe = newYearAudio.subscribe(setAudioState);
    void newYearAudio.attemptAutoplay();
    return () => {
      unsubscribe();
    };
  }, []);

  // When browser autoplay policies block initial playback, unlock on the first valid user gesture
  useEffect(() => {
    if (audioState !== 'blocked') return;

    let handled = false;
    const handleFirstGesture = (event: Event) => {
      if (handled) return;
      const target = event.target as HTMLElement | null;
      // Let the explicit mute/unmute toggle handle its own click without double-triggering
      if (target?.closest('[data-audio-toggle="true"]')) return;
      handled = true;
      void newYearAudio.enableFromGesture(false);
    };

    window.addEventListener('pointerdown', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', handleFirstGesture, { capture: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };
  }, [audioState]);

  // Detect touch capability & prefetch aggregate celebration count
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsTouchDevice(
        'ontouchstart' in window || navigator.maxTouchPoints > 0
      );
    }
    void loadInitialCount();
  }, [loadInitialCount]);

  // Route-specific document metadata (restores originals on unmount)
  useEffect(() => {
    const previousTitle = document.title;
    const setMeta = (
      selector: string,
      attr: 'content',
      value: string
    ): (() => void) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) return () => {};
      const prev = el.getAttribute(attr);
      el.setAttribute(attr, value);
      return () => {
        if (prev !== null) el.setAttribute(attr, prev);
      };
    };

    document.title = SHARE_TITLE;
    const restorers = [
      setMeta('meta[name="description"]', 'content', PAGE_DESCRIPTION),
      setMeta('meta[property="og:title"]', 'content', SHARE_TITLE),
      setMeta('meta[property="og:description"]', 'content', PAGE_DESCRIPTION),
      setMeta('meta[property="og:url"]', 'content', SHARE_URL),
      setMeta(
        'meta[property="og:image"]',
        'content',
        'https://japarmysholly.dev/og-new-year-2027.jpg'
      ),
      setMeta('meta[name="twitter:title"]', 'content', SHARE_TITLE),
      setMeta('meta[name="twitter:description"]', 'content', PAGE_DESCRIPTION),
    ];

    // Ensure midnight background on body to prevent white overscroll bounce on mobile
    const prevBodyBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = '#050508';

    return () => {
      document.title = previousTitle;
      document.body.style.backgroundColor = prevBodyBg;
      restorers.forEach((fn) => fn());
      newYearAudio.stopForUnmount();
      if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const handleFireworkBurst = useCallback(() => {
    newYearAudio.playFireworkSparkle();
  }, []);

  // Strictly synchronized with actual Web Audio playback state
  const isSoundPlaying = audioSupported && audioState === 'playing';

  const handleToggleSound = useCallback(async () => {
    if (!audioSupported) return;

    if (isSoundPlaying) {
      newYearAudio.mute(true);
      return;
    }

    await newYearAudio.enableFromGesture(false);
  }, [audioSupported, isSoundPlaying]);

  const handleEnableSoundPrompt = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (!audioSupported) return;
      await newYearAudio.enableFromGesture(false);
    },
    [audioSupported]
  );

  const handleEnter2027 = useCallback(() => {
    if (phase !== 'opening') return;

    // Only start music here if autoplay was blocked and the visitor has NOT explicitly muted.
    // If already playing, do nothing so the soundtrack continues completely uninterrupted.
    if (audioSupported && audioState === 'blocked') {
      void newYearAudio.enableFromGesture(true);
    }

    // Record anonymous browser/device entry once and refresh aggregate count
    if (!entryInFlightRef.current) {
      entryInFlightRef.current = true;
      setCounterStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'));
      void recordCelebrationEntryOnce()
        .then((count) => {
          if (count !== null) {
            setEntryCount(count);
            setCounterStatus('ready');
          } else {
            setCounterStatus((prev) => (prev === 'ready' ? 'ready' : 'unavailable'));
          }
        })
        .finally(() => {
          entryInFlightRef.current = false;
        });
    }

    if (prefersReducedMotion) {
      setPhase('revealed');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    setPhase('entering');
    canvasRef.current?.triggerOpeningSalvo();

    enterTimerRef.current = window.setTimeout(() => {
      setPhase('revealed');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, 820);
  }, [audioState, audioSupported, phase, prefersReducedMotion]);

  const handleReplayOpening = useCallback(() => {
    if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
    setPhase('opening');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBackgroundPointer = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (prefersReducedMotion) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, [data-no-firework="true"]')) {
        return;
      }
      canvasRef.current?.burstAt(e.clientX, e.clientY, 1.0);
    },
    [prefersReducedMotion]
  );

  const handleShare = useCallback(async () => {
    const sharePayload = `${SHARE_TEXT} ${SHARE_URL}`;

    const setTemporaryStatus = (status: 'shared' | 'copied') => {
      setShareStatus(status);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => {
        setShareStatus('idle');
      }, 3200);
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: SHARE_TITLE,
          text: SHARE_TEXT,
          url: SHARE_URL,
        });
        setTemporaryStatus('shared');
        return;
      } catch (err) {
        // If user explicitly dismissed the native share sheet, don't force clipboard toast
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Clipboard fallback (modern + legacy textarea fallback for mobile WebViews)
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(sharePayload);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = sharePayload;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setTemporaryStatus('copied');
    } catch {
      // Graceful fallback if clipboard is blocked
      setTemporaryStatus('copied');
    }
  }, []);

  return (
    <div
      onClick={handleBackgroundPointer}
      className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#050508] text-[#F7F3E9] selection:bg-[#D4AF37]/30 selection:text-[#FFF8E7]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(212, 175, 55, 0.10) 0%, transparent 65%), radial-gradient(ellipse 70% 45% at 50% 108%, rgba(184, 138, 56, 0.08) 0%, transparent 60%)',
      }}
    >
      {/* Subtle atmospheric gold mist & hairline framing */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 20% 25%, rgba(230, 199, 122, 0.045) 0%, transparent 45%), radial-gradient(circle at 80% 72%, rgba(212, 175, 55, 0.04) 0%, transparent 48%)',
        }}
      />

      {/* Lightweight Interactive Golden Fireworks & Floating Particles Canvas */}
      <FireworksCanvas
        ref={canvasRef}
        mode={phase === 'opening' ? 'opening' : 'celebration'}
        reducedMotion={prefersReducedMotion}
        onBurst={handleFireworkBurst}
      />

      {/* Fixed Minimal Top Controls (Audio Toggle + Subtle Year Crest) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <div className="pointer-events-auto flex items-center gap-2.5">
          {phase === 'revealed' && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="flex items-center gap-2 rounded-full border border-[#D4AF37]/25 bg-[#09080f]/70 px-3.5 py-1.5 backdrop-blur-md"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#E6C77A] shadow-[0_0_8px_rgba(230,199,122,0.9)]" />
              <span className="font-serif text-xs tracking-[0.26em] text-[#E6C77A]">
                2027
              </span>
            </motion.div>
          )}
        </div>

        {audioSupported && (
          <button
            type="button"
            data-audio-toggle="true"
            onClick={handleToggleSound}
            aria-label={
              isSoundPlaying
                ? 'Mute background celebration music'
                : 'Enable background celebration music'
            }
            aria-pressed={isSoundPlaying}
            className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#09080f]/75 px-3.5 py-2 text-xs font-medium tracking-[0.14em] text-[#E6C77A] backdrop-blur-md transition-all duration-300 hover:border-[#E6C77A]/70 hover:bg-[#14111b]/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C77A]/70"
          >
            {isSoundPlaying ? (
              <>
                <Volume2 className="h-4 w-4 text-[#F3DFA2]" />
                <span className="hidden uppercase sm:inline">Sound On</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-[#C6BBA6]" />
                <span className="hidden uppercase text-[#C6BBA6] sm:inline">
                  Sound Off
                </span>
              </>
            )}
          </button>
        )}
      </header>

      {/* Main Experience Layers */}
      <AnimatePresence mode="wait">
        {phase !== 'revealed' ? (
          <motion.section
            key="opening-screen"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{
              opacity: phase === 'entering' ? 0 : 1,
              scale: phase === 'entering' && !prefersReducedMotion ? 1.03 : 1,
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.75,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative z-20 flex min-h-[100dvh] flex-col items-center justify-center px-6 py-20 text-center"
          >
            {/* Delicate Vertical Gold Thread */}
            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? false : { scaleY: 0, opacity: 0 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              className="mb-8 h-14 w-px origin-top bg-gradient-to-b from-transparent via-[#D4AF37]/70 to-[#F3DFA2]"
            />

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="mb-5 text-[11px] font-medium uppercase tracking-[0.38em] text-[#D4AF37]/90 sm:text-xs"
            >
              A Midnight Celebration
            </motion.p>

            <motion.h1
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.25 }}
              className="font-serif text-[clamp(2.9rem,9.5vw,6.2rem)] font-medium leading-[1.03] tracking-[0.06em] text-transparent bg-clip-text"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFF7DF 0%, #F0D58C 42%, #C99A3B 100%)',
                textShadow: '0 0 42px rgba(212, 175, 55, 0.18)',
              }}
            >
              HELLO, 2027.
            </motion.h1>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.45 }}
              className="mt-8 space-y-2.5 text-sm font-normal uppercase tracking-[0.26em] text-[#EDE5D5]/90 sm:text-base sm:tracking-[0.3em]"
            >
              <p>A NEW YEAR.</p>
              <p>NEW POSSIBILITIES.</p>
              <p className="text-[#E6C77A]">GREATER BEGINNINGS.</p>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.65 }}
              className="mt-12 flex flex-col items-center gap-4"
            >
              <button
                type="button"
                onClick={handleEnter2027}
                disabled={phase === 'entering'}
                className="group relative inline-flex min-h-[54px] items-center justify-center gap-3 overflow-hidden rounded-full border border-[#F3DFA2]/70 px-10 py-3.5 text-sm font-semibold uppercase tracking-[0.24em] text-[#0A0805] shadow-[0_0_32px_rgba(212,175,55,0.28)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_46px_rgba(230,199,122,0.45)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F3DFA2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050508] active:scale-[0.99] disabled:opacity-70"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, #F6E2A8 0%, #DFB95B 50%, #C69535 100%)',
                }}
              >
                <span className="relative z-10">ENTER 2027</span>
                <Sparkles className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
              </button>

              {audioSupported && audioState === 'blocked' && phase === 'opening' && (
                <motion.button
                  type="button"
                  data-testid="tap-to-enable-sound"
                  onClick={handleEnableSoundPrompt}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2.5 rounded-full border border-[#E6C77A]/55 bg-[#0c0a12]/80 px-6 py-2.5 text-xs font-medium uppercase tracking-[0.22em] text-[#F3DFA2] shadow-[0_0_24px_rgba(212,175,55,0.18)] backdrop-blur-md transition-all duration-300 hover:border-[#F3DFA2] hover:bg-[#171320]/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C77A]"
                >
                  <Volume2 className="h-4 w-4 text-[#E6C77A]" />
                  <span>TAP TO ENABLE SOUND</span>
                </motion.button>
              )}
            </motion.div>

            {!prefersReducedMotion && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.55 }}
                transition={{ duration: 1, delay: 1.1 }}
                className="mt-10 text-xs tracking-[0.16em] text-[#C6BBA6]"
              >
                {isTouchDevice
                  ? 'Tap anywhere in the sky for golden fireworks'
                  : 'Click anywhere in the sky for golden fireworks'}
              </motion.p>
            )}
          </motion.section>
        ) : (
          <motion.main
            key="greeting-experience"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.9,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative z-20 mx-auto flex w-full max-w-3xl flex-col items-center px-5 pb-20 pt-24 sm:px-8 sm:pt-28"
          >
            {/* Grand Year Crest */}
            <div className="mb-10 text-center sm:mb-12">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.38em] text-[#D4AF37]">
                Welcome To
              </p>
              <h1
                className="font-serif text-[clamp(3.6rem,13vw,6.8rem)] font-medium leading-none tracking-[0.08em] text-transparent bg-clip-text"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFF8E7 0%, #ECD084 48%, #B88A38 100%)',
                }}
              >
                2027
              </h1>
              <div
                aria-hidden="true"
                className="mx-auto mt-5 flex items-center justify-center gap-3"
              >
                <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#D4AF37]/70 sm:w-20" />
                <span className="h-1.5 w-1.5 rotate-45 bg-[#E6C77A]" />
                <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#D4AF37]/70 sm:w-20" />
              </div>
              {!prefersReducedMotion && (
                <p className="mt-4 text-xs tracking-[0.14em] text-[#C6BBA6]/80">
                  {isTouchDevice
                    ? 'Tap anywhere in the midnight sky to light more fireworks'
                    : 'Click anywhere in the midnight sky to light more fireworks'}
                </p>
              )}
            </div>

            {/* Main Greeting Letter Card */}
            <article className="relative w-full rounded-2xl border border-[#D4AF37]/25 bg-[#09080f]/75 px-6 py-9 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-md sm:rounded-3xl sm:px-12 sm:py-14">
              {/* Refined Corner Filigree Accents */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 border-l border-t border-[#D4AF37]/50"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-3.5 h-5 w-5 border-r border-t border-[#D4AF37]/50"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3.5 left-3.5 h-5 w-5 border-b border-l border-[#D4AF37]/50"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3.5 right-3.5 h-5 w-5 border-b border-r border-[#D4AF37]/50"
              />

              <div className="space-y-6 text-left sm:space-y-7">
                {GREETING_PARAGRAPHS.map((paragraph, idx) => (
                  <motion.p
                    key={idx}
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: 14 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.65,
                      delay: prefersReducedMotion ? 0 : 0.12 + idx * 0.1,
                      ease: 'easeOut',
                    }}
                    className={
                      idx === 0
                        ? 'font-serif text-xl font-medium leading-[1.6] text-[#FFF8E7] sm:text-2xl'
                        : 'text-[16px] font-normal leading-[1.85] text-[#EDE5D5]/92 sm:text-[18px]'
                    }
                  >
                    {paragraph}
                  </motion.p>
                ))}

                {/* Celebratory Finale Line */}
                <motion.div
                  initial={
                    prefersReducedMotion ? false : { opacity: 0, y: 14 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.7,
                    delay: prefersReducedMotion ? 0 : 0.85,
                  }}
                  className="pt-4 text-center sm:pt-6"
                >
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-6 h-px w-24 bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent"
                  />
                  <p
                    className="font-serif text-2xl font-semibold tracking-[0.12em] text-transparent bg-clip-text sm:text-4xl"
                    style={{
                      backgroundImage:
                        'linear-gradient(90deg, #D4AF37 0%, #FFF3C4 50%, #D4AF37 100%)',
                    }}
                  >
                    HAPPY NEW YEAR 2027!
                  </p>
                </motion.div>
              </div>
            </article>

            {/* Share Action Section */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.7,
                delay: prefersReducedMotion ? 0 : 0.95,
              }}
              className="mt-10 flex flex-col items-center gap-3 text-center"
            >
              <button
                type="button"
                onClick={handleShare}
                className="group inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full border border-[#F3DFA2]/65 px-9 py-3 text-xs font-semibold uppercase tracking-[0.22em] text-[#0A0805] shadow-[0_0_28px_rgba(212,175,55,0.24)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_40px_rgba(230,199,122,0.42)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F3DFA2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050508] active:scale-[0.99] sm:text-sm"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, #F6E2A8 0%, #DFB95B 52%, #C69535 100%)',
                }}
              >
                {shareStatus === 'idle' ? (
                  <>
                    <Share2 className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
                    <span>SHARE THE JOY</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>
                      {shareStatus === 'copied'
                        ? 'LINK COPIED TO SHARE'
                        : 'SHARED WITH JOY'}
                    </span>
                  </>
                )}
              </button>

              <p
                aria-live="polite"
                className="min-h-[1.25rem] text-xs tracking-[0.06em] text-[#E6C77A]/85"
              >
                {shareStatus === 'copied'
                  ? 'Greeting message and link copied to your clipboard.'
                  : shareStatus === 'shared'
                    ? 'Thank you for sharing the New Year wishes.'
                    : 'Pass this greeting along to someone special.'}
              </p>
            </motion.div>

            {/* Closing Signature Section */}
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: prefersReducedMotion ? 0 : 1.05,
              }}
              className="relative mt-16 w-full overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-b from-[#0c0a12]/70 to-[#060509]/85 px-6 py-12 text-center backdrop-blur-sm sm:mt-20 sm:px-10 sm:py-16"
            >
              {/* Soft Golden Halo Behind Signature */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 42%, rgba(212, 175, 55, 0.12) 0%, transparent 64%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center">
                <p className="text-[11px] font-medium uppercase tracking-[0.34em] text-[#C6BBA6] sm:text-xs">
                  WITH APPRECIATION,
                </p>

                <h2
                  className="mt-4 font-serif text-3xl font-medium tracking-[0.14em] text-transparent bg-clip-text sm:text-4xl"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, #FFF7DF 0%, #E6C77A 65%, #B88A38 100%)',
                  }}
                >
                  PAMILERIN AJAGBE
                </h2>

                <div
                  aria-hidden="true"
                  className="my-5 h-px w-16 bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent"
                />

                <p className="font-serif text-lg italic tracking-[0.04em] text-[#EDE5D5]/90 sm:text-xl">
                  &ldquo;Here&apos;s to an extraordinary 2027.&rdquo;
                </p>

                {/* Subtle Personal Monogram & Controls */}
                <div className="mt-10 flex flex-wrap items-center justify-center gap-5 border-t border-[#D4AF37]/15 pt-7 text-xs text-[#C6BBA6]/75">
                  <Link
                    to="/"
                    className="inline-flex items-center gap-2 tracking-[0.14em] transition-colors hover:text-[#E6C77A]"
                  >
                    <img
                      src="/logo-mark-dark.png"
                      alt=""
                      aria-hidden="true"
                      className="h-5 w-5 rounded-sm object-contain opacity-85"
                    />
                    <span>japarmysholly.dev</span>
                  </Link>

                  <span aria-hidden="true" className="text-[#D4AF37]/35">
                    &middot;
                  </span>

                  <button
                    type="button"
                    onClick={handleReplayOpening}
                    className="inline-flex items-center gap-1.5 tracking-[0.12em] transition-colors hover:text-[#E6C77A]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Replay Opening</span>
                  </button>

                  {!prefersReducedMotion && (
                    <>
                      <span aria-hidden="true" className="text-[#D4AF37]/35">
                        &middot;
                      </span>
                      <button
                        type="button"
                        onClick={() => canvasRef.current?.triggerFinale()}
                        className="inline-flex items-center gap-1.5 tracking-[0.12em] transition-colors hover:text-[#E6C77A]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Ignite Fireworks</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.section>

            {/* Live Aggregate Celebration Entry Counter */}
            <CelebrationCounter
              count={entryCount}
              status={counterStatus}
              reducedMotion={prefersReducedMotion}
              onRetry={() => {
                void loadInitialCount();
              }}
            />
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
