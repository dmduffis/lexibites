"use client";

import { createDeck } from "@/app/dashboard/actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function CreateDeckForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const res = await createDeck(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/dashboard/decks/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="deck-name" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--lb-muted)]">
          New study set
        </label>
        <input
          id="deck-name"
          name="name"
          type="text"
          required
          maxLength={120}
          placeholder="e.g. Kitchen vocab"
          className="lb-input"
          disabled={pending}
        />
      </div>
      <button type="submit" className="lb-btn-primary shrink-0 py-3 disabled:opacity-60" disabled={pending}>
        {pending ? "Creating…" : "Create deck"}
      </button>
      {error ? <p className="w-full text-sm text-[var(--lb-danger)] sm:col-span-full">{error}</p> : null}
    </form>
  );
}
