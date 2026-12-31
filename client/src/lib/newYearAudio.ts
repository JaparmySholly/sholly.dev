/**
 * Original Web Audio API ambient celebration soundscape ("Midnight Champagne").
 * - Starts seamlessly on explicit visitor interaction (e.g., clicking "ENTER 2027").
 * - Default preference is ON; remembers explicit mute choice for the current session.
 * - Never restarts abruptly if already playing smoothly.
 * - Gracefully returns false if AudioContext is unavailable or blocked.
 */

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

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
    );
  }

  public isCurrentlyPlaying(): boolean {
    return this.isPlaying && this.ctx?.state === 'running';
  }

  public getSessionMuted(): boolean {
    try {
      return window.sessionStorage.getItem(MUTED_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  }

  public setSessionMuted(muted: boolean): void {
    try {
      window.sessionStorage.setItem(MUTED_SESSION_KEY, muted ? 'true' : 'false');
    } catch {
      // Ignore storage restrictions in private browsing
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isSupported()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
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

  public async enable(withEntryFlourish = false): Promise<boolean> {
    // Avoid abrupt restarts if already playing smoothly
    if (this.isPlaying && this.ctx?.state === 'running') {
      this.setSessionMuted(false);
      return true;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') {
        this.isPlaying = false;
        return false;
      }

      this.isPlaying = true;
      this.setSessionMuted(false);

      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(
        Math.max(this.masterGain.gain.value, 0.0001),
        now
      );
      this.masterGain.gain.exponentialRampToValueAtTime(0.75, now + 0.85);

      this.stopLoops();
      this.playPadChord(CHORD_PROGRESSION[this.chordIndex]);
      this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;

      if (withEntryFlourish) {
        // Gentle celebratory golden arpeggio on entering 2027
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

      return true;
    } catch {
      this.isPlaying = false;
      return false;
    }
  }

  public disable(persistSessionMute = true): void {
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
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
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
