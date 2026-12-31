/**
 * Original Web Audio API ambient celebration soundscape ("Midnight Champagne").
 * - Attempts immediate playback on page load (respecting browser autoplay policies).
 * - Uses a single AudioContext and single loop schedule (no duplicate playback).
 * - Resumes cleanly on first valid user gesture when browser blocks autoplay.
 * - Never restarts abruptly when already playing across section transitions.
 * - Remembers explicit mute choice for the current session (never auto-unmutes).
 */

export type AudioPlaybackState =
  | 'idle'
  | 'playing'
  | 'blocked'
  | 'muted'
  | 'unsupported';

type StateListener = (state: AudioPlaybackState) => void;

const MUTED_SESSION_KEY = 'ny2027-audio-muted';

// Warm celebratory harmonic progression (Cmaj9 -> Am9 -> Fmaj9 -> G6)
const CHORD_PROGRESSION: number[][] = [
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 164.81, 220.0, 246.94, 329.63],  // Am9
  [87.31, 174.61, 220.0, 261.63, 329.63],  // Fmaj9
  [98.0, 196.0, 246.94, 293.66, 329.63],   // G6
];

// Gentle pentatonic celesta shimmer notes
const SHIMMER_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

class NewYearAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private chordTimer: number | null = null;
  private shimmerTimer: number | null = null;
  private chordIndex = 0;
  private isPlaying = false;
  private state: AudioPlaybackState = 'idle';
  private listeners = new Set<StateListener>();
  private startInFlight: Promise<AudioPlaybackState> | null = null;
  private stateChangeHandler: (() => void) | null = null;

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
    );
  }

  public getState(): AudioPlaybackState {
    if (!this.isSupported()) return 'unsupported';
    if (this.getSessionMuted() && !this.isPlaying) return 'muted';
    if (this.isPlaying && this.ctx?.state === 'running') return 'playing';
    return this.state;
  }

  public isCurrentlyPlaying(): boolean {
    return this.isPlaying && this.ctx?.state === 'running';
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(next: AudioPlaybackState): void {
    if (this.state === next) return;
    this.state = next;
    this.listeners.forEach((fn) => fn(next));
  }

  public getSessionMuted(): boolean {
    try {
      return window.sessionStorage.getItem(MUTED_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private setSessionMuted(muted: boolean): void {
    try {
      window.sessionStorage.setItem(MUTED_SESSION_KEY, muted ? 'true' : 'false');
    } catch {
      // Ignore storage restrictions in private browsing
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isSupported()) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.stateChangeHandler = () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'running' && this.isPlaying) {
          this.setState('playing');
        } else if (this.ctx.state !== 'running' && this.isPlaying) {
          this.isPlaying = false;
          this.stopLoops();
          this.setState(this.getSessionMuted() ? 'muted' : 'blocked');
        }
      };
      this.ctx.addEventListener('statechange', this.stateChangeHandler);
    }
    return this.ctx;
  }

  private playPadChord(frequencies: number[]): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const duration = 6.2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.Q.setValueAtTime(0.7, now);
    filter.connect(this.masterGain);

    frequencies.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 2) * 3.5, now);

      const peak = idx === 0 ? 0.055 : 0.024;
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.exponentialRampToValueAtTime(peak, now + 1.8);
      noteGain.gain.exponentialRampToValueAtTime(peak * 0.72, now + 4.4);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(noteGain);
      noteGain.connect(filter);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  private playShimmerNote(freq?: number, volume = 0.028, delaySec = 0): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const start = this.ctx.currentTime + delaySec;
    const targetFreq =
      freq ?? SHIMMER_NOTES[Math.floor(Math.random() * SHIMMER_NOTES.length)];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(targetFreq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.1);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(start);
    osc.stop(start + 2.15);
  }

  private beginLoops(withFlourish: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    // Prevent duplicate loops if already active
    if (this.isPlaying && this.chordTimer !== null) return;

    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(
      Math.max(this.masterGain.gain.value, 0.0001),
      now
    );
    this.masterGain.gain.exponentialRampToValueAtTime(0.75, now + 0.85);

    this.stopLoops();
    this.playPadChord(CHORD_PROGRESSION[this.chordIndex]);
    this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;

    if (withFlourish) {
      [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
        this.playShimmerNote(note, 0.026, i * 0.14);
      });
    }

    this.chordTimer = window.setInterval(() => {
      this.playPadChord(CHORD_PROGRESSION[this.chordIndex]);
      this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;
    }, 5200);

    this.shimmerTimer = window.setInterval(() => {
      if (Math.random() > 0.35) {
        this.playShimmerNote();
      }
    }, 2400);

    this.setState('playing');
  }

  /**
   * Attempt autoplay once on initial page load.
   * Respects explicit session mute and browser autoplay policies (bounded timeout; never loops retries).
   */
  public async attemptAutoplay(): Promise<AudioPlaybackState> {
    if (!this.isSupported()) {
      this.setState('unsupported');
      return 'unsupported';
    }
    if (this.getSessionMuted()) {
      this.setState('muted');
      return 'muted';
    }
    if (this.isCurrentlyPlaying()) {
      this.setState('playing');
      return 'playing';
    }
    if (this.startInFlight) {
      return this.startInFlight;
    }

    this.startInFlight = (async () => {
      const ctx = this.ensureContext();
      if (!ctx) {
        this.setState('unsupported');
        return 'unsupported' as const;
      }

      try {
        if (ctx.state === 'suspended') {
          // Bounded race: browsers that block autoplay often leave resume() pending until a user gesture.
          await Promise.race([
            ctx.resume().catch(() => {}),
            new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
          ]);
        }

        if (ctx.state === 'running' && !this.getSessionMuted()) {
          this.beginLoops(false);
          return 'playing' as const;
        }

        this.isPlaying = false;
        this.setState(this.getSessionMuted() ? 'muted' : 'blocked');
        return this.state;
      } catch {
        this.isPlaying = false;
        this.setState('blocked');
        return 'blocked' as const;
      }
    })();

    try {
      return await this.startInFlight;
    } finally {
      this.startInFlight = null;
    }
  }

  /**
   * Start or resume playback from a valid user gesture.
   * Calls ctx.resume() synchronously inside the gesture stack for iOS Safari / mobile compatibility.
   * If already playing smoothly, returns 'playing' without restarting the soundtrack.
   */
  public async enableFromGesture(
    withEntryFlourish = false
  ): Promise<AudioPlaybackState> {
    if (!this.isSupported()) {
      this.setState('unsupported');
      return 'unsupported';
    }
    if (this.isCurrentlyPlaying()) {
      this.setSessionMuted(false);
      this.setState('playing');
      return 'playing';
    }

    this.setSessionMuted(false);
    const ctx = this.ensureContext();
    if (!ctx) {
      this.setState('unsupported');
      return 'unsupported';
    }

    try {
      // Invoke resume() synchronously within the user-gesture call stack
      const resumePromise =
        ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();

      await Promise.race([
        resumePromise,
        new Promise<void>((resolve) => window.setTimeout(resolve, 500)),
      ]);

      if (ctx.state === 'running') {
        this.beginLoops(withEntryFlourish);
        return 'playing';
      }

      this.isPlaying = false;
      this.setState('blocked');
      return 'blocked';
    } catch {
      this.isPlaying = false;
      this.setState('blocked');
      return 'blocked';
    }
  }

  public mute(persistSessionMute = true): void {
    this.isPlaying = false;
    if (persistSessionMute) {
      this.setSessionMuted(true);
    }
    this.stopLoops();

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(
        Math.max(this.masterGain.gain.value, 0.0001),
        now
      );
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    }

    this.setState('muted');
  }

  public stopForUnmount(): void {
    this.isPlaying = false;
    this.stopLoops();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(
        Math.max(this.masterGain.gain.value, 0.0001),
        now
      );
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    }
  }

  public playFireworkSparkle(): void {
    if (!this.isPlaying || !this.ctx || this.ctx.state !== 'running') return;
    const baseNote =
      SHIMMER_NOTES[Math.floor(Math.random() * SHIMMER_NOTES.length)];
    this.playShimmerNote(baseNote, 0.022);
    this.playShimmerNote(baseNote * 1.5, 0.012, 0.09);
  }

  private stopLoops(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.shimmerTimer !== null) {
      window.clearInterval(this.shimmerTimer);
      this.shimmerTimer = null;
    }
  }
}

export const newYearAudio = new NewYearAmbientAudio();
