export type TtsBackend = "browser" | "remote";

/** Remote when any server-side TTS provider key is configured. */
export function getTtsBackendFromEnv(): TtsBackend {
  return process.env.OPENAI_API_KEY?.trim() ||
    process.env.ELEVENLABS_API_KEY?.trim()
    ? "remote"
    : "browser";
}
