import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { ProfileForm } from "@/components/dashboard/ProfileForm";
import { isAllowedLanguageCode, normalizeLanguageCodes } from "@/lib/languageOptions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Profile · Lexi",
};

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/profile");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, native_language, target_language, learning_languages")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return (
      <p className="border border-line bg-muted px-4 py-3 text-[14px] text-ink">
        Could not load profile: {error.message}
      </p>
    );
  }

  const rawLearning = profile?.learning_languages as string[] | null | undefined;
  const learning = normalizeLanguageCodes(
    Array.isArray(rawLearning) && rawLearning.length > 0
      ? rawLearning
      : profile?.target_language
        ? [String(profile.target_language).toLowerCase()]
        : ["en"],
  );
  const learningSafe = learning.length ? learning : ["en"];

  const nativeRaw =
    (profile?.native_language as string | null)?.toLowerCase().split(/[-_]/)[0] ??
    "en";
  const initialNative = isAllowedLanguageCode(nativeRaw) ? nativeRaw : "en";

  return (
    <div className="space-y-8">
      <DashboardPageHeader eyebrow="You" title="Profile">
        Tell us about yourself and the languages you are learning.
      </DashboardPageHeader>

      <ProfileForm
        initialDisplayName={(profile?.display_name as string | null) ?? ""}
        initialNative={initialNative}
        initialLearning={learningSafe}
      />
    </div>
  );
}
