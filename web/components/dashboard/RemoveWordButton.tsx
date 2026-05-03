"use client";

import { removeWordFromDeck } from "@/app/dashboard/actions";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = { deckId: string; savedWordId: string };

export function RemoveWordButton({ deckId, savedWordId }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await removeWordFromDeck(deckId, savedWordId);
          router.refresh();
        })
      }
      className="shrink-0 text-sm font-medium text-[var(--lb-muted)] underline-offset-2 hover:text-[var(--lb-danger)] hover:underline disabled:opacity-50"
    >
      Remove
    </button>
  );
}
