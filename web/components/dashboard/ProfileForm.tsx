"use client";

import { updateLearningProfile } from "@/app/dashboard/actions";
import { LANGUAGE_OPTIONS } from "@/lib/languageOptions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function ProfileForm({
  initialDisplayName,
  initialNative,
  initialLearning,
}: {
  initialDisplayName: string;
  initialNative: string;
  initialLearning: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [native, setNative] = useState(initialNative);
  const [learning, setLearning] = useState<string[]>(() => [...initialLearning]);

  function toggleLearning(code: string) {
    setLearning((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      return [...prev, code];
    });
  }

  function moveLearning(index: number, dir: -1 | 1) {
    const j = index + dir;
    setLearning((prev) => {
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[j]] = [next[j]!, next[index]!];
      return next;
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const r = await updateLearningProfile({
        displayName,
        nativeLanguage: native,
        learningLanguages: learning,
      });
      if ("error" in r) {
        setMessage({ kind: "err", text: r.error });
        return;
      }
      setMessage({ kind: "ok", text: "Saved." });
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="gm-card max-w-xl space-y-8 p-6">
      <div>
        <label className="flex flex-col gap-2 text-[14px]">
          <span className="font-medium text-pitch-black">Display name</span>
          <span className="text-[13px] font-normal text-graphite-border">
            We use the first word for greetings (e.g. &quot;Alex Kim&quot; → Alex).
          </span>
          <input
            className="gm-input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex Kim"
            autoComplete="name"
          />
        </label>
      </div>

      <div>
        <label className="flex flex-col gap-2 text-[14px]">
          <span className="font-medium text-pitch-black">Native language</span>
          <select
            className="gm-input"
            value={native}
            onChange={(e) => setNative(e.target.value)}
          >
            {LANGUAGE_OPTIONS.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <p className="text-[14px] font-medium text-pitch-black">
          Languages you&apos;re learning
        </p>
        <p className="mt-1 text-[13px] text-graphite-border">
          Pick one or more. The first in your list is the primary target for Lexi
          hints (same as before when you only had one).
        </p>
        <ul className="mt-4 grid list-none gap-2 p-0 sm:grid-cols-2">
          {LANGUAGE_OPTIONS.map((o) => (
            <li key={o.code}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-graphite-border px-3 py-2 text-[14px] hover:bg-marketplace-gray/60">
                <input
                  type="checkbox"
                  checked={learning.includes(o.code)}
                  onChange={() => toggleLearning(o.code)}
                  className="h-4 w-4 shrink-0"
                />
                <span>{o.label}</span>
              </label>
            </li>
          ))}
        </ul>

        {learning.length > 0 ? (
          <div className="mt-5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-graphite-border">
              Order (primary first)
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px] text-pitch-black">
              {learning.map((code, i) => {
                const label =
                  LANGUAGE_OPTIONS.find((o) => o.code === code)?.label ?? code;
                return (
                  <li key={`${code}-${i}`} className="flex items-center gap-2">
                    <span className="flex-1">{label}</span>
                    <button
                      type="button"
                      className="gm-btn-outline-pill px-2 py-1 text-[12px]"
                      disabled={pending || i === 0}
                      onClick={() => moveLearning(i, -1)}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      className="gm-btn-outline-pill px-2 py-1 text-[12px]"
                      disabled={pending || i === learning.length - 1}
                      onClick={() => moveLearning(i, 1)}
                    >
                      Down
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}
      </div>

      {message ? (
        <p
          className={
            message.kind === "ok"
              ? "text-[14px] text-pitch-black"
              : "text-[14px] text-red-700"
          }
        >
          {message.text}
        </p>
      ) : null}

      <button type="submit" className="gm-btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
