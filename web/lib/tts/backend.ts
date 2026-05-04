export type TtsBackend = "browser" | "remote";

/** Matches `/api/tts` + words page: remote when OpenAI key is set. */
export function getTtsBackendFromEnv(): TtsBackend {
  return process.env.OPENAI_API_KEY?.trim() ? "remote" : "browser";
}
