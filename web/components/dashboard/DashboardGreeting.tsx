"use client";

import {
  englishTimeGreeting,
  primaryStudyLanguageForGreeting,
  studyTimeGreeting,
  timeSlotFromHour,
} from "@/lib/dashboardGreeting";

type Props = {
  firstName: string;
  nativeLanguage: string | null;
  learningLanguages: string[];
};

function buildGreeting(
  firstName: string,
  nativeLanguage: string | null,
  learningLanguages: string[],
): string {
  const slot = timeSlotFromHour(new Date().getHours());
  const en = englishTimeGreeting(slot);
  const studyLang = primaryStudyLanguageForGreeting(
    learningLanguages,
    nativeLanguage,
  );
  const study = studyLang != null ? studyTimeGreeting(slot, studyLang) : null;
  const main = `${en}, ${firstName}`;
  return study ? `${main} — ${study}` : main;
}

export function DashboardGreeting({
  firstName,
  nativeLanguage,
  learningLanguages,
}: Props) {
  const text = buildGreeting(firstName, nativeLanguage, learningLanguages);

  return (
    <h1
      className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]"
      suppressHydrationWarning
    >
      {text}
    </h1>
  );
}
