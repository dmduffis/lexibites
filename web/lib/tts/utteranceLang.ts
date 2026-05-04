import { resolveLanguageNameToIso6391 } from "@/lib/tts/languageNameMappings";

/** Arabic presentation forms + main Arabic block + Persian extras commonly mixed */
const ARABIC_SCRIPT =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Hebrew */
const HEBREW_SCRIPT = /[\u0590-\u05FF]/;

/** ISO 639-2 (B/T) bibliographic codes → ISO 639-1 */
const ISO6392_TO_6391: Record<string, string> = {
  ara: "ar",
  spa: "es",
  fra: "fr",
  deu: "de",
  ger: "de",
  por: "pt",
  zho: "zh",
  chi: "zh",
  jpn: "ja",
  kor: "ko",
  rus: "ru",
  tur: "tr",
  pes: "fa",
  fas: "fa",
  per: "fa",
  bul: "bg",
  ell: "el",
  gre: "el",
  ces: "cs",
  cze: "cs",
  cym: "cy",
  wel: "cy",
  baq: "eu",
  eus: "eu",
  hun: "hu",
  ice: "is",
  isl: "is",
  geo: "ka",
  kat: "ka",
  mac: "mk",
  may: "ms",
  msa: "ms",
  dut: "nl",
  nld: "nl",
  rum: "ro",
  ron: "ro",
  slo: "sk",
  alb: "sq",
  sqi: "sq",
  ukr: "uk",
  vie: "vi",
  vol: "vo",
  hin: "hi",
  ben: "bn",
  tam: "ta",
  tel: "te",
  mar: "mr",
  guj: "gu",
  pan: "pa",
  bod: "bo",
  tib: "bo",
  sin: "si",
  snd: "sd",
  urd: "ur",
  pus: "ps",
  swa: "sw",
  amh: "am",
  hau: "ha",
  lit: "lt",
  lav: "lv",
  est: "et",
  fin: "fi",
  dan: "da",
  nor: "no",
  nob: "nb",
  nno: "nn",
  swe: "sv",
  pol: "pl",
};

/**
 * Map subtitle/source language hints (often ISO codes) to BCP-47-ish tags for SpeechSynthesis.
 */
export function utteranceLangFromHint(
  hint: string | null | undefined,
): string | undefined {
  const s = hint?.trim();
  if (!s || s.toLowerCase() === "auto") return undefined;

  const m = s.match(/^([a-z]{2,3})(?:[-_]([a-zA-Z]{2}))?$/i);
  if (m) {
    let base = m[1].toLowerCase();
    const region = m[2]?.toUpperCase();
    if (base.length === 3 && ISO6392_TO_6391[base]) {
      base = ISO6392_TO_6391[base];
    }
    return region ? `${base}-${region}` : base;
  }
  return undefined;
}

/**
 * Primary subtag for OpenAI `language` (ISO 639-1), e.g. `ar-SA` → `ar`.
 */
export function primaryLanguageCode(
  bcp47: string | undefined,
): string | undefined {
  if (!bcp47?.trim()) return undefined;
  const base = bcp47.trim().split(/[-_]/)[0]?.toLowerCase();
  if (!base || base.length < 2) return undefined;
  if (base.length === 3 && ISO6392_TO_6391[base]) {
    return ISO6392_TO_6391[base];
  }
  if (base.length === 2) return base;
  return undefined;
}

/**
 * Resolve language for TTS from hint + word text (script detection when hint is missing or "Arabic").
 */
export function inferUtteranceLang(
  wordText: string,
  hint: string | null | undefined,
): string | undefined {
  const fromCode = utteranceLangFromHint(hint);
  if (fromCode) return fromCode;

  if (hint?.trim()) {
    const fromEnglishName = resolveLanguageNameToIso6391(hint);
    if (fromEnglishName) return fromEnglishName;
  }

  const w = wordText.trim();
  if (w) {
    if (ARABIC_SCRIPT.test(w)) return "ar";
    if (HEBREW_SCRIPT.test(w)) return "he";
  }

  return undefined;
}
