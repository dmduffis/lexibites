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
      <p className="border border-graphite-border bg-marketplace-gray px-4 py-3 text-[14px] text-pitch-black">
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
      <div>
        <h1 className="gm-heading text-[28px] leading-[1.2] sm:text-[36px]">
          Profile
        </h1>
        <p className="mt-2 max-w-xl text-[14px] text-graphite-border">
          Native language, what you&apos;re learning, and how we greet you on the
          overview.
        </p>
      </div>

      <ProfileForm
        initialDisplayName={(profile?.display_name as string | null) ?? ""}
        initialNative={initialNative}
        initialLearning={learningSafe}
      />
    </div>
  );
}
