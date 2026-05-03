export type TimeSlot = "morning" | "afternoon" | "evening" | "late";

export function timeSlotFromHour(hour: number): TimeSlot {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "late";
}

const EN: Record<TimeSlot, string> = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
  late: "Hello",
};

/** Time-of-day greeting in a study language (base ISO 639-1). */
const STUDY: Partial<Record<string, Record<TimeSlot, string>>> = {
  es: {
    morning: "Buenos días",
    afternoon: "Buenas tardes",
    evening: "Buenas tardes",
    late: "Buenas noches",
  },
  fr: {
    morning: "Bonjour",
    afternoon: "Bon après-midi",
    evening: "Bonsoir",
    late: "Bonsoir",
  },
  de: {
    morning: "Guten Morgen",
    afternoon: "Guten Tag",
    evening: "Guten Abend",
    late: "Guten Abend",
  },
  it: {
    morning: "Buongiorno",
    afternoon: "Buon pomeriggio",
    evening: "Buonasera",
    late: "Buonasera",
  },
  pt: {
    morning: "Bom dia",
    afternoon: "Boa tarde",
    evening: "Boa tarde",
    late: "Boa noite",
  },
  nl: {
    morning: "Goedemorgen",
    afternoon: "Goedemiddag",
    evening: "Goedenavond",
    late: "Goedenavond",
  },
  ja: {
    morning: "おはようございます",
    afternoon: "こんにちは",
    evening: "こんばんは",
    late: "こんばんは",
  },
  ko: {
    morning: "좋은 아침이에요",
    afternoon: "안녕하세요",
    evening: "안녕하세요",
    late: "안녕하세요",
  },
  zh: {
    morning: "早上好",
    afternoon: "下午好",
    evening: "晚上好",
    late: "晚上好",
  },
  ru: {
    morning: "Доброе утро",
    afternoon: "Добрый день",
    evening: "Добрый вечер",
    late: "Добрый вечер",
  },
  pl: {
    morning: "Dzień dobry",
    afternoon: "Dzień dobry",
    evening: "Dobry wieczór",
    late: "Dobry wieczór",
  },
  sv: {
    morning: "God morgon",
    afternoon: "God eftermiddag",
    evening: "God kväll",
    late: "God kväll",
  },
  tr: {
    morning: "Günaydın",
    afternoon: "İyi günler",
    evening: "İyi akşamlar",
    late: "İyi akşamlar",
  },
  el: {
    morning: "Καλημέρα",
    afternoon: "Καλησπέρα",
    evening: "Καλησπέρα",
    late: "Καλησπέρα",
  },
  ar: {
    morning: "صباح الخير",
    afternoon: "مساء الخير",
    evening: "مساء الخير",
    late: "مساء الخير",
  },
  hi: {
    morning: "सुप्रभात",
    afternoon: "नमस्ते",
    evening: "शुभ संध्या",
    late: "शुभ रात्रि",
  },
};

export function englishTimeGreeting(slot: TimeSlot): string {
  return EN[slot];
}

export function studyTimeGreeting(slot: TimeSlot, langBase: string): string | null {
  const base = langBase.toLowerCase().split(/[-_]/)[0] ?? "";
  if (base === "en") return null;
  const row = STUDY[base];
  if (!row) return null;
  return row[slot] ?? null;
}

export function primaryStudyLanguageForGreeting(
  learning: string[],
  native: string | null,
): string | null {
  const n = (native ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
  for (const code of learning) {
    const b = code.toLowerCase().split(/[-_]/)[0] ?? "";
    if (!b) continue;
    if (b !== n) return b;
  }
  const first = learning[0]?.toLowerCase().split(/[-_]/)[0];
  return first && first !== n ? first : learning[0] ?? null;
}

/** Study phrases for the time slot (one per learning language we have copy for). */
export function studyGreetingPhrases(
  slot: TimeSlot,
  learning: string[],
  native: string | null,
): string[] {
  const n = (native ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
  const out: string[] = [];
  const seen = new Set<string>();
  for (const code of learning) {
    const b = (code.toLowerCase().split(/[-_]/)[0] ?? "").trim();
    if (!b || seen.has(b)) continue;
    seen.add(b);
    if (b === "en" || b === n) continue;
    const phrase = studyTimeGreeting(slot, b);
    if (phrase) out.push(phrase);
  }
  return out;
}

/** Stable pseudo-random index (same on server and client) from a seed string. */
export function pickGreetingPhraseIndex(seed: string, phraseCount: number): number {
  if (phraseCount <= 1) return 0;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % phraseCount;
}
