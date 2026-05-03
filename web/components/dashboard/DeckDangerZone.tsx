"use client";

import { deleteDeck } from "@/app/dashboard/actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Props = { deckId: string; deckName: string };

export function DeckDangerZone({ deckId, deckName }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="mt-12 border-t border-[var(--lb-border)] pt-8">
      <h2 className="text-sm font-semibold text-[var(--lb-muted)]">Danger zone</h2>
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 text-sm font-medium text-[var(--lb-danger)] underline-offset-2 hover:underline"
        >
          Delete deck &quot;{deckName}&quot;
        </button>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-sm text-[var(--lb-muted)]">Delete this deck? Cards in it are only unlinked — your saved words stay in the library.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const r = await deleteDeck(deckId);
                if (r.ok) {
                  router.push("/dashboard/decks");
                  router.refresh();
                }
              })
            }
            className="rounded-full border border-[var(--lb-danger)] bg-[var(--lb-danger-bg)] px-4 py-2 text-sm font-semibold text-[var(--lb-danger)] disabled:opacity-50"
          >
            {pending ? "Deleting…" : "Yes, delete"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="text-sm text-[var(--lb-muted)] hover:underline">
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
