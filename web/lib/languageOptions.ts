/** BCP-47 base codes we allow on the learner profile (subset). */
export const LANGUAGE_OPTIONS: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "nl", label: "Dutch" },
  { code: "sv", label: "Swedish" },
  { code: "da", label: "Danish" },
  { code: "no", label: "Norwegian" },
  { code: "fi", label: "Finnish" },
  { code: "pl", label: "Polish" },
  { code: "ru", label: "Russian" },
  { code: "uk", label: "Ukrainian" },
  { code: "el", label: "Greek" },
  { code: "tr", label: "Turkish" },
  { code: "ar", label: "Arabic" },
  { code: "hi", label: "Hindi" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh", label: "Chinese (Mandarin)" },
  { code: "vi", label: "Vietnamese" },
  { code: "id", label: "Indonesian" },
  { code: "cs", label: "Czech" },
  { code: "ro", label: "Romanian" },
  { code: "he", label: "Hebrew" },
];

const allowed = new Set(LANGUAGE_OPTIONS.map((o) => o.code));

export function isAllowedLanguageCode(code: string): boolean {
  return allowed.has(code.toLowerCase());
}

export function normalizeLanguageCodes(codes: string[]): string[] {
  const out: string[] = [];
  for (const c of codes) {
    const x = c.trim().toLowerCase().split(/[-_]/)[0] ?? "";
    if (x && isAllowedLanguageCode(x) && !out.includes(x)) out.push(x);
  }
  return out;
}
