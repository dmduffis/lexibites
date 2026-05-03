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
  const main = `${en}, ${firstName}`;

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

  return (
    <div suppressHydrationWarning>
      <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
        {main}
      </h1>
      {studyLine ? (
        <p className="mt-1.5 text-[14px] leading-snug text-graphite-border sm:text-[15px]">
          {studyLine}
        </p>
      ) : null}
    </div>
  );
}
