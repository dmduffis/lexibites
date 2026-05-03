import type { User } from "@supabase/supabase-js";

/** First token for greetings — prefers profile display_name, then OAuth fields, then email local part. */
export function learnerFirstName(
  user: Pick<User, "email" | "user_metadata">,
  profileDisplayName: string | null | undefined,
): string {
  const fromProfile = (profileDisplayName ?? "").trim().split(/\s+/)[0]?.trim();
  if (fromProfile) return fromProfile;

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const pick = (key: string) => {
    const v = meta?.[key];
    return typeof v === "string" && v.trim() ? v.trim() : "";
  };
  const given = pick("given_name") || pick("first_name");
  if (given) return given;
  const full = pick("full_name") || pick("name");
  if (full) {
    const token = full.split(/\s+/)[0]?.trim();
    if (token) return token;
  }
  const local = user.email?.split("@")[0]?.trim() ?? "";
  const fromEmail = local.split(/[.+_-]/)[0]?.trim() ?? "";
  if (fromEmail) return fromEmail;
  return "there";
}
