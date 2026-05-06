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

/**
 * Extra ISO 639-1 languages for subtitle/gloss fields (merged with {@link LANGUAGE_OPTIONS}, deduped by code).
 */
const EXTRA_LANGUAGE_AUTOCOMPLETE: { code: string; label: string }[] = [
  { code: "ar", label: "Arabic (Modern Standard)" },
  { code: "ar-EG", label: "Arabic (Egyptian)" },
  { code: "ar-SA", label: "Arabic (Saudi / Gulf)" },
  { code: "ar-AE", label: "Arabic (Emirati)" },
  { code: "ar-IQ", label: "Arabic (Iraqi)" },
  { code: "ar-SY", label: "Arabic (Syrian / Levantine)" },
  { code: "ar-LB", label: "Arabic (Lebanese / Levantine)" },
  { code: "ar-JO", label: "Arabic (Jordanian / Levantine)" },
  { code: "ar-PS", label: "Arabic (Palestinian / Levantine)" },
  { code: "ar-MA", label: "Arabic (Moroccan)" },
  { code: "ar-TN", label: "Arabic (Tunisian)" },
  { code: "ar-DZ", label: "Arabic (Algerian)" },
  { code: "pt-BR", label: "Portuguese (Brazil)" },
  { code: "pt-PT", label: "Portuguese (Portugal)" },
  { code: "th", label: "Thai" },
  { code: "tl", label: "Filipino / Tagalog" },
  { code: "ms", label: "Malay" },
  { code: "bn", label: "Bengali" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "mr", label: "Marathi" },
  { code: "gu", label: "Gujarati" },
  { code: "pa", label: "Punjabi" },
  { code: "ur", label: "Urdu" },
  { code: "fa", label: "Persian (Farsi)" },
  { code: "sw", label: "Swahili" },
  { code: "hu", label: "Hungarian" },
  { code: "bg", label: "Bulgarian" },
  { code: "hr", label: "Croatian" },
  { code: "sr", label: "Serbian" },
  { code: "bs", label: "Bosnian" },
  { code: "sk", label: "Slovak" },
  { code: "sl", label: "Slovenian" },
  { code: "sq", label: "Albanian" },
  { code: "mk", label: "Macedonian" },
  { code: "et", label: "Estonian" },
  { code: "lv", label: "Latvian" },
  { code: "lt", label: "Lithuanian" },
  { code: "is", label: "Icelandic" },
  { code: "ga", label: "Irish" },
  { code: "cy", label: "Welsh" },
  { code: "eu", label: "Basque" },
  { code: "ca", label: "Catalan" },
  { code: "gl", label: "Galician" },
  { code: "lb", label: "Luxembourgish" },
  { code: "mt", label: "Maltese" },
  { code: "af", label: "Afrikaans" },
  { code: "ka", label: "Georgian" },
  { code: "hy", label: "Armenian" },
  { code: "az", label: "Azerbaijani" },
  { code: "kk", label: "Kazakh" },
  { code: "ky", label: "Kyrgyz" },
  { code: "uz", label: "Uzbek" },
  { code: "mn", label: "Mongolian" },
  { code: "ne", label: "Nepali" },
  { code: "si", label: "Sinhala" },
  { code: "km", label: "Khmer" },
  { code: "lo", label: "Lao" },
  { code: "my", label: "Burmese" },
  { code: "ps", label: "Pashto" },
  { code: "sd", label: "Sindhi" },
  { code: "am", label: "Amharic" },
  { code: "ha", label: "Hausa" },
  { code: "yo", label: "Yoruba" },
  { code: "zu", label: "Zulu" },
  { code: "xh", label: "Xhosa" },
  { code: "nb", label: "Norwegian Bokmål" },
  { code: "nn", label: "Norwegian Nynorsk" },
  { code: "yi", label: "Yiddish" },
  { code: "jv", label: "Javanese" },
  { code: "su", label: "Sundanese" },
  { code: "ceb", label: "Cebuano" },
  { code: "rw", label: "Kinyarwanda" },
  { code: "so", label: "Somali" },
  { code: "mg", label: "Malagasy" },
  { code: "fy", label: "Western Frisian" },
  { code: "fo", label: "Faroese" },
  { code: "mi", label: "Māori" },
];

/** Sorted by English label; use for searchable language fields (subtitle code, gloss). */
export const LANGUAGE_AUTOCOMPLETE_OPTIONS: { code: string; label: string }[] =
  (() => {
    const byCode = new Map<string, string>();
    for (const o of LANGUAGE_OPTIONS) byCode.set(o.code, o.label);
    for (const o of EXTRA_LANGUAGE_AUTOCOMPLETE) {
      if (!byCode.has(o.code)) byCode.set(o.code, o.label);
    }
    return [...byCode.entries()]
      .map(([code, label]) => ({ code, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "en"));
  })();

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
