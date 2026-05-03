export {};

declare global {
  /** Some TS `lib: dom` versions omit this event; keep for the composer. */
  interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
  }

  /** Web Speech API — explicit name avoids collisions with partial DOM typings */
  class LexiSpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onresult: ((ev: SpeechRecognitionEvent) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
  }

  interface Window {
    SpeechRecognition?: typeof LexiSpeechRecognition;
    webkitSpeechRecognition?: typeof LexiSpeechRecognition;
  }
}
