/**
 * Browser Speech Synthesis with Chrome/Safari voice-loading quirks handled.
 * See https://bugs.chromium.org/p/chromium/issues/detail?id=1031475
 */
export function speakBrowser(text: string, lang?: string): void {
  if (typeof window === "undefined") return;
  const synth = window.speechSynthesis;
  if (!synth) return;

  const trimmed = text.trim();
  if (!trimmed) return;

  function pickVoice(forLang: string): SpeechSynthesisVoice | null {
    const voices = synth.getVoices();
    if (!voices.length) return null;
    const lower = forLang.toLowerCase();
    const base = lower.split("-")[0] ?? lower;
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith(lower)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
      null
    );
  }

  function enqueue(withLang: boolean) {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(trimmed);
    if (withLang && lang) {
      u.lang = lang;
      const voice = pickVoice(lang);
      if (voice) u.voice = voice;
    }
    u.onerror = () => {
      if (withLang && lang) enqueue(false);
    };
    synth.speak(u);
  }

  function run() {
    enqueue(!!lang);
  }

  if (synth.getVoices().length > 0) {
    run();
    return;
  }

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    synth.removeEventListener("voiceschanged", start);
    run();
  };

  synth.addEventListener("voiceschanged", start);
  window.setTimeout(start, 400);
}
