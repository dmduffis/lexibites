"use client";

import {
  englishTimeGreeting,
  pickGreetingPhraseIndex,
  studyGreetingPhrases,
  timeSlotFromHour,
} from "@/lib/dashboardGreeting";
import { useMemo } from "react";

type Props = {
  firstName: string;
  nativeLanguage: string | null;
  learningLanguages: string[];
};

export function DashboardGreeting({
  firstName,
  nativeLanguage,
  learningLanguages,
}: Props) {
  const slot = timeSlotFromHour(new Date().getHours());
  const en = englishTimeGreeting(slot);

  const langKey = learningLanguages.join(",");
  const phrases = useMemo(
    () => studyGreetingPhrases(slot, learningLanguages, nativeLanguage),
    [slot, langKey, nativeLanguage],
  );

  const phraseListKey = phrases.join("|");
  const phrasePick = useMemo(() => {
    const len = phrases.length;
    if (len === 0) return 0;
    const seed = `${firstName}|${langKey}|${slot}|${phraseListKey}`;
    return pickGreetingPhraseIndex(seed, len);
  }, [firstName, langKey, slot, phraseListKey]);

  const studyLine = phrases.length > 0 ? phrases[phrasePick]! : null;
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div suppressHydrationWarning>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
        {today}
      </p>
      <h1 className="mt-2 font-display text-[40px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[56px]">
        {en},
        <br />
        {firstName}
      </h1>
      {studyLine ? (
        <p className="mt-3 max-w-md text-[15px] leading-snug text-ink-soft">
          {studyLine}
        </p>
      ) : null}
    </div>
  );
}
