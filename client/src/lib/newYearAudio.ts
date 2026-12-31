/**
 * Original Web Audio API ambient celebration soundscape ("Midnight Champagne").
 * - Attempts immediate playback on page load (respecting browser autoplay policies).
 * - Uses a single AudioContext, soft compressor, and single loop schedule (no duplicate playback).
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

const EXPLICIT_MUTE_SESSION_KEY = 'ny2027-audio-explicit-mute';
const LEGACY_AUDIO_KEYS = ['ny2027-audio-muted', 'ny2027-audio-enabled'];

// Warm celebratory harmonic progression (Cmaj9 -> Am9 -> Fmaj9 -> G6)
const CHORD_PROGRESSION: number[][] = [
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 164.81, 220.0, 246.94, 329.63],  // Am9
  [87.31, 174.61, 220.0, 261.63, 329.63],  // Fmaj9
  [98.0, 196.0, 246.94, 293.66, 329.63],   // G6
];

// Gentle celebratory celesta/harp melody motifs per chord
const MELODY_MOTIFS: number[][] = [
  [523.25, 659.25, 783.99, 987.77], // C5 E5 G5 B5
  [440.0, 523.25, 659.25, 783.99],  // A4 C5 E5 G5
  [523.25, 659.25, 880.0, 783.99],  // C5 E5 A5 G5
  [587.33, 659.25, 783.99, 1046.5], // D5 E5 G5 C6
];

// Gentle pentatonic celesta shimmer notes for fireworks
const SHIMMER_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

class NewYearAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private chordTimer: number | null = null;
  private chordIndex = 0;
  private isPlaying = false;
  private state: AudioPlaybackState = 'idle';
  private listeners = new Set<StateListener>();
  private startInFlight: Promise<AudioPlaybackState> | null = null;
  private stateChangeHandler: (() => void) | null = null;
  private migratedLegacyKeys = false;

  private clearLegacyAudioKeys(): void {
    if (this.migratedLegacyKeys || typeof window === 'undefined') return;
    this.migratedLegacyKeys = true;
    for (const key of LEGACY_AUDIO_KEYS) {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // Ignore storage restrictions
      }
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage restrictions
      }
    }
  }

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
    this.clearLegacyAudioKeys();
    try {
      return window.sessionStorage.getItem(EXPLICIT_MUTE_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private setSessionMuted(muted: boolean): void {
    this.clearLegacyAudioKeys();
    try {
      if (muted) {
        window.sessionStorage.setItem(EXPLICIT_MUTE_SESSION_KEY, 'true');
      } else {
        window.sessionStorage.removeItem(EXPLICIT_MUTE_SESSION_KEY);
      }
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

      // Gentle master compressor keeps the soundtrack warm, clearly audible, and free of clipping
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(3, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.01, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.stateChangeHandler = () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'running') {
          if (this.isPlaying) {
            this.setState('playing');
          } else if (!this.getSessionMuted()) {
            // If audio hardware finishes resuming slightly after initial timeout, start immediately
            this.beginLoops(false);
          }
        } else if (this.isPlaying) {
          this.isPlaying = false;
          this.stopLoops();
          this.setState(this.getSessionMuted() ? 'muted' : 'blocked');
        }
      };
      this.ctx.addEventListener('statechange', this.stateChangeHandler);
    }
    return this.ctx;
  }

  private playBar(chordIdx: number): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const frequencies = CHORD_PROGRESSION[chordIdx];
    const motif = MELODY_MOTIFS[chordIdx];
    const now = this.ctx.currentTime;
    const duration = 5.6;

    // Warm lush pad bed (clearly audible without harshness)
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(0.65, now);
    filter.connect(this.masterGain);

    frequencies.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 2) * 3.5, now);

      const peak = idx === 0 ? 0.18 : 0.095;
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.exponentialRampToValueAtTime(peak, now + 0.45);
      noteGain.gain.exponentialRampToValueAtTime(peak * 0.78, now + 3.8);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(noteGain);
      noteGain.connect(filter);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    });

    // Delicate champagne celesta arpeggio woven over the pad
    motif.forEach((note, stepIdx) => {
      this.playBellNote(note, 0.095, 0.08 + stepIdx * 1.15, 2.2);
    });
  }

  private playBellNote(
    freq?: number,
    volume = 0.09,
    delaySec = 0,
    decaySec = 2.0
  ): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const start = this.ctx.currentTime + delaySec;
    const targetFreq =
      freq ?? SHIMMER_NOTES[Math.floor(Math.random() * SHIMMER_NOTES.length)];

    // Fundamental + soft octave harmonic for warm bell/celesta timbre
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(targetFreq, start);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(targetFreq * 2, start);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.18, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decaySec);

    osc1.connect(gain);
    osc2.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + decaySec + 0.05);
    osc2.stop(start + decaySec + 0.05);
  }

  private beginLoops(withFlourish: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    // Prevent duplicate loops if already active
    if (this.isPlaying && this.chordTimer !== null) return;

    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(
      Math.max(this.masterGain.gain.value, 0.001),
      now
    );
    this.masterGain.gain.exponentialRampToValueAtTime(0.85, now + 0.35);

    this.stopLoops();
    this.playBar(this.chordIndex);
    this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;

    if (withFlourish) {
      [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
        this.playBellNote(note, 0.08, i * 0.12, 1.6);
      });
    }

    this.chordTimer = window.setInterval(() => {
      this.playBar(this.chordIndex);
      this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;
    }, 4800);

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
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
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
    this.playBellNote(baseNote, 0.06, 0, 1.4);
    this.playBellNote(baseNote * 1.5, 0.035, 0.08, 1.1);
  }

  private stopLoops(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
  }
}

export const newYearAudio = new NewYearAmbientAudio();
