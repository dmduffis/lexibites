"use client";

import { LexiComposer } from "@/components/dashboard/LexiComposer";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function OverviewSearch() {
  const [value, setValue] = useState("");
  const router = useRouter();

  function submit() {
    const q = value.trim();
    const url =
      q.length > 0
        ? `/dashboard/words?q=${encodeURIComponent(q)}`
        : "/dashboard/words";
    router.push(url);
  }

  return (
    <LexiComposer
      value={value}
      onChange={setValue}
      onSubmit={submit}
      placeholder="Search words or open your library…"
    />
  );
}
