/**
 * English language names / phrases → ISO 639-1 codes for TTS (`SpeechSynthesis` / OpenAI).
 * Keys are normalized: lowercase, trimmed, internal whitespace collapsed, diacritics removed.
 */

/** Unicode NFD + strip combining marks (français → francais, español → espanol). */
function stripCombiningMarks(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Exact match after normalizeLanguageNameHint(). */
export const EXACT_LANGUAGE_NAMES: Record<string, string> = {
  afrikaans: "af",
  albanian: "sq",
  amharic: "am",
  arabic: "ar",
  armenian: "hy",
  assamese: "as",
  azerbaijani: "az",
  azeri: "az",
  basque: "eu",
  belarusian: "be",
  bengali: "bn",
  bosnian: "bs",
  bulgarian: "bg",
  burmese: "my",
  catalan: "ca",
  chinese: "zh",
  croatian: "hr",
  czech: "cs",
  danish: "da",
  dutch: "nl",
  english: "en",
  estonian: "et",
  filipino: "tl",
  finnish: "fi",
  french: "fr",
  /** After diacritic folding (français etc.) */
  francais: "fr",
  galician: "gl",
  georgian: "ka",
  german: "de",
  greek: "el",
  "modern greek": "el",
  gujarati: "gu",
  haitian: "ht",
  "haitian creole": "ht",
  hausa: "ha",
  hebrew: "he",
  hindi: "hi",
  hungarian: "hu",
  icelandic: "is",
  indonesian: "id",
  irish: "ga",
  italian: "it",
  japanese: "ja",
  javanese: "jv",
  kannada: "kn",
  kazakh: "kk",
  khmer: "km",
  korean: "ko",
  kurdish: "ku",
  lao: "lo",
  latin: "la",
  latvian: "lv",
  lithuanian: "lt",
  luxembourgish: "lb",
  macedonian: "mk",
  malay: "ms",
  malayalam: "ml",
  maltese: "mt",
  mandarin: "zh",
  maori: "mi",
  marathi: "mr",
  mongolian: "mn",
  nepali: "ne",
  norwegian: "no",
  odia: "or",
  oriya: "or",
  pashto: "ps",
  persian: "fa",
  farsi: "fa",
  polish: "pl",
  portuguese: "pt",
  portugues: "pt",
  punjabi: "pa",
  romanian: "ro",
  russian: "ru",
  sanskrit: "sa",
  serbian: "sr",
  sindhi: "sd",
  sinhala: "si",
  sinhalese: "si",
  slovak: "sk",
  slovenian: "sl",
  spanish: "es",
  espanol: "es",
  sundanese: "su",
  swahili: "sw",
  swedish: "sv",
  tagalog: "tl",
  tamil: "ta",
  telugu: "te",
  thai: "th",
  turkish: "tr",
  ukrainian: "uk",
  urdu: "ur",
  uzbek: "uz",
  vietnamese: "vi",
  welsh: "cy",
  yiddish: "yi",
  zulu: "zu",

  // Common qualifiers / synonyms (exact phrases as users might store them)
  cantonese: "zh",
  "mandarin chinese": "zh",
  "traditional chinese": "zh",
  "simplified chinese": "zh",
  "standard arabic": "ar",
  "modern standard arabic": "ar",
  "egyptian arabic": "ar-EG",
  "levantine arabic": "ar-LB",
  "gulf arabic": "ar-SA",
  "maghrebi arabic": "ar-MA",
  "north levantine arabic": "ar-LB",
  "south levantine arabic": "ar-PS",
  "mesopotamian arabic": "ar-IQ",
  "peninsular arabic": "ar-SA",
  "tunisian arabic": "ar-TN",
  "moroccan arabic": "ar-MA",
  "algerian arabic": "ar-DZ",
  "iraqi arabic": "ar-IQ",
  "syrian arabic": "ar-SY",
  "lebanese arabic": "ar-LB",
  "palestinian arabic": "ar-PS",
  "jordanian arabic": "ar-JO",
  "saudi arabic": "ar-SA",
  "emirati arabic": "ar-AE",

  "brazilian portuguese": "pt-BR",
  "portuguese (brazil)": "pt-BR",
  "brazilian portugues": "pt-BR",
  "portugues brasileiro": "pt-BR",
  "european portuguese": "pt-PT",
  "portuguese (portugal)": "pt-PT",
  "iberian portuguese": "pt-PT",
  "latin american spanish": "es",
  "european spanish": "es",
  castilian: "es",
  "castilian spanish": "es",

  "american english": "en",
  "british english": "en",
  "australian english": "en",
  "canadian english": "en",
  ukenglish: "en",
  usenglish: "en",

  "mainland chinese": "zh",
  taiwanese: "zh",
  "taiwan mandarin": "zh",

  "norwegian bokmal": "nb",
  "norwegian bokmål": "nb",
  "norwegian nynorsk": "nn",

  "persian (farsi)": "fa",
  "persian farsi": "fa",

  scottish: "gd",
  "scottish gaelic": "gd",
  "irish gaelic": "ga",

  "indonesian bahasa": "id",
  bahasa: "id",
  "bahasa indonesia": "id",
  "bahasa melayu": "ms",
  malaysian: "ms",

  bangla: "bn",
  bangladeshi: "bn",

  esperanto: "eo",
  interlingua: "ia",

  // ISO 639-2 / Glottolog-style English names (single tokens)
  abkhazian: "ab",
  faroese: "fo",
  frisian: "fy",
  "western frisian": "fy",
  /** ISO 639-3 `sco`; no ISO 639-1 — nearest for TTS */
  scots: "en",
  greenlandic: "kl",
  kalaallisut: "kl",
  lingala: "ln",
  malagasy: "mg",
  maldivian: "dv",
  dhivehi: "dv",
  montenegrin: "sr",
  occitan: "oc",
  sepedi: "nso",
  sesotho: "st",
  setswana: "tn",
  shona: "sn",
  siswati: "ss",
  tsonga: "ts",
  tswana: "tn",
  venda: "ve",
  xhosa: "xh",

  /** Further ISO 639-1 English names (standard terminology) */
  afar: "aa",
  akan: "ak",
  aragonese: "an",
  avaric: "av",
  aymara: "ay",
  bashkir: "ba",
  bihari: "bh",
  bislama: "bi",
  bambara: "bm",
  breton: "br",
  chechen: "ce",
  chamorro: "ch",
  corsican: "co",
  cree: "cr",
  "church slavic": "cu",
  chuvash: "cv",
  dzongkha: "dz",
  ewe: "ee",
  fijian: "fj",
  fulah: "ff",
  guarani: "gn",
  herero: "hz",
  "hiri motu": "ho",
  igbo: "ig",
  ido: "io",
  interlingue: "ie",
  inuktitut: "iu",
  kikuyu: "ki",
  kongo: "kg",
  kuanyama: "kj",
  kanuri: "kr",
  kashmiri: "ks",
  komi: "kv",
  cornish: "kw",
  kyrgyz: "ky",
  ganda: "lg",
  limburgan: "li",
  "luba-katanga": "lu",
  marshallese: "mh",
  "north ndebele": "nd",
  "south ndebele": "nr",
  ndonga: "ng",
  nauruan: "na",
  chichewa: "ny",
  ojibwa: "oj",
  oromo: "om",
  ossetian: "os",
  pali: "pi",
  quechua: "qu",
  romansh: "rm",
  rundi: "rn",
  sardinian: "sc",
  "northern sami": "se",
  samoan: "sm",
  somali: "so",
  tahitian: "ty",
  tajik: "tg",
  tatar: "tt",
  tigrinya: "ti",
  tongan: "to",
  turkmen: "tk",
  twi: "tw",
  uighur: "ug",
  uyghur: "ug",
  volapuk: "vo",
  walloon: "wa",
  yoruba: "yo",
  wolof: "wo",
  zhuang: "za",
  "sichuan yi": "ii",

  // Roman numerals / misc labels sometimes seen
  nb: "nb",
  nn: "nn",
};

/**
 * Longer phrases first (matched with `includes`). Avoid very short needles.
 */
export const SUBSTRING_LANGUAGE_RULES: ReadonlyArray<{
  pattern: string;
  code: string;
}> = [
  { pattern: "modern standard arabic", code: "ar" },
  { pattern: "north levantine arabic", code: "ar-LB" },
  { pattern: "south levantine arabic", code: "ar-PS" },
  { pattern: "mesopotamian arabic", code: "ar-IQ" },
  { pattern: "peninsular arabic", code: "ar-SA" },
  { pattern: "levantine arabic", code: "ar-LB" },
  { pattern: "maghrebi arabic", code: "ar-MA" },
  { pattern: "egyptian arabic", code: "ar-EG" },
  { pattern: "gulf arabic", code: "ar-SA" },
  { pattern: "standard arabic", code: "ar" },
  { pattern: "mandarin chinese", code: "zh" },
  { pattern: "traditional chinese", code: "zh" },
  { pattern: "simplified chinese", code: "zh" },
  { pattern: "latin american spanish", code: "es" },
  { pattern: "european spanish", code: "es" },
  { pattern: "castilian spanish", code: "es" },
  { pattern: "brazilian portuguese", code: "pt-BR" },
  { pattern: "portuguese (brazil)", code: "pt-BR" },
  { pattern: "european portuguese", code: "pt-PT" },
  { pattern: "portuguese (portugal)", code: "pt-PT" },
  { pattern: "american english", code: "en" },
  { pattern: "british english", code: "en" },
  { pattern: "canadian english", code: "en" },
  { pattern: "australian english", code: "en" },
  { pattern: "norwegian bokmål", code: "nb" },
  { pattern: "norwegian bokmal", code: "nb" },
  { pattern: "norwegian nynorsk", code: "nn" },
  { pattern: "bahasa indonesia", code: "id" },
  { pattern: "bahasa melayu", code: "ms" },
  { pattern: "haitian creole", code: "ht" },
  { pattern: "persian (farsi)", code: "fa" },
  { pattern: "scottish gaelic", code: "gd" },
  { pattern: "irish gaelic", code: "ga" },
  { pattern: "western frisian", code: "fy" },

  // Shorter / language family hints (after longer phrases)
  { pattern: "mandarin", code: "zh" },
  { pattern: "cantonese", code: "zh" },
  { pattern: "yue chinese", code: "zh" },
  { pattern: "wu chinese", code: "zh" },
  { pattern: "min nan", code: "zh" },
  { pattern: "hokkien", code: "zh" },

  { pattern: "arabic", code: "ar" },
  { pattern: "hebrew", code: "he" },
  { pattern: "persian", code: "fa" },
  { pattern: "farsi", code: "fa" },
  { pattern: "russian", code: "ru" },
  { pattern: "japanese", code: "ja" },
  { pattern: "korean", code: "ko" },
  { pattern: "chinese", code: "zh" },
  { pattern: "spanish", code: "es" },
  { pattern: "french", code: "fr" },
  { pattern: "german", code: "de" },
  { pattern: "italian", code: "it" },
  { pattern: "portuguese", code: "pt" },
  { pattern: "turkish", code: "tr" },
  { pattern: "vietnamese", code: "vi" },
  { pattern: "thai", code: "th" },
  { pattern: "hindi", code: "hi" },
  { pattern: "urdu", code: "ur" },
  { pattern: "bengali", code: "bn" },
  { pattern: "tamil", code: "ta" },
  { pattern: "telugu", code: "te" },
  { pattern: "marathi", code: "mr" },
  { pattern: "gujarati", code: "gu" },
  { pattern: "punjabi", code: "pa" },
  { pattern: "polish", code: "pl" },
  { pattern: "ukrainian", code: "uk" },
  { pattern: "czech", code: "cs" },
  { pattern: "slovak", code: "sk" },
  { pattern: "hungarian", code: "hu" },
  { pattern: "romanian", code: "ro" },
  { pattern: "bulgarian", code: "bg" },
  { pattern: "croatian", code: "hr" },
  { pattern: "serbian", code: "sr" },
  { pattern: "slovenian", code: "sl" },
  { pattern: "greek", code: "el" },
  { pattern: "finnish", code: "fi" },
  { pattern: "swedish", code: "sv" },
  { pattern: "norwegian", code: "no" },
  { pattern: "danish", code: "da" },
  { pattern: "dutch", code: "nl" },
  { pattern: "swahili", code: "sw" },
  { pattern: "indonesian", code: "id" },
  { pattern: "malay", code: "ms" },
  { pattern: "filipino", code: "tl" },
  { pattern: "tagalog", code: "tl" },
].sort((a, b) => b.pattern.length - a.pattern.length);

/** Keys of EXACT_LANGUAGE_NAMES folded the same way as {@link normalizeLanguageNameHint}. */
function buildFoldedExactLookup(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, code] of Object.entries(EXACT_LANGUAGE_NAMES)) {
    const fk = stripCombiningMarks(
      key.trim().toLowerCase().replace(/\s+/g, " "),
    );
    if (!(fk in out)) out[fk] = code;
  }
  return out;
}

let foldedExactLookup: Record<string, string> | undefined;

function lookupExactIso6391(normalizedFoldedHint: string): string | undefined {
  const direct = EXACT_LANGUAGE_NAMES[normalizedFoldedHint];
  if (direct !== undefined) return direct;
  if (!foldedExactLookup) foldedExactLookup = buildFoldedExactLookup();
  return foldedExactLookup[normalizedFoldedHint];
}

export function normalizeLanguageNameHint(hint: string): string {
  return stripCombiningMarks(
    hint.trim().toLowerCase().replace(/\s+/g, " "),
  );
}

/**
 * Resolve English language names / phrases to ISO 639-1.
 */
export function resolveLanguageNameToIso6391(hint: string): string | undefined {
  const n = normalizeLanguageNameHint(hint);
  if (!n || n === "auto") return undefined;

  const exact = lookupExactIso6391(n);
  if (exact !== undefined) return exact;

  for (const { pattern, code } of SUBSTRING_LANGUAGE_RULES) {
    const p = stripCombiningMarks(pattern.toLowerCase());
    if (n.includes(p)) return code;
  }

  return undefined;
}
