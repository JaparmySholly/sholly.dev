/**
 * Browser Speech Synthesis (TTS) & Speech Recognition (STT) helpers
 * for the embedded Portfolio SHOLLY AI assistant.
 */

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' code block omitted ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakReply(text: string): boolean {
  if (!isTtsSupported()) return false;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
    utterance.rate = 1.0;
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function cancelSpeech(): void {
  if (isTtsSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

interface SpeechRecognitionAlt {
  transcript: string;
}
interface SpeechRecognitionRes {
  isFinal: boolean;
  0: SpeechRecognitionAlt;
}
interface SpeechRecognitionEv {
  results: ArrayLike<SpeechRecognitionRes>;
}
interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEv) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSttCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSttSupported(): boolean {
  return getSttCtor() !== null;
}

export function createVoiceInput(handlers: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}): { start: () => void; stop: () => void } | null {
  const Ctor = getSttCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.continuous = false;
  rec.interimResults = true;
  rec.lang = 'en-US';
  rec.onresult = (ev) => {
    let transcript = '';
    let isFinal = false;
    for (let i = 0; i < ev.results.length; i += 1) {
      const item = ev.results[i];
      if (item && item[0]?.transcript) {
        transcript += item[0].transcript;
        if (item.isFinal) isFinal = true;
      }
    }
    if (transcript.trim()) {
      handlers.onTranscript(transcript.trim(), isFinal);
    }
  };
  rec.onerror = (ev) => handlers.onError?.(ev.error || 'microphone_error');
  rec.onend = () => handlers.onEnd?.();
  return {
    start: () => rec.start(),
    stop: () => rec.stop(),
  };
}
