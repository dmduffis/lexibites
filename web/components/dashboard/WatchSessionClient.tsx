"use client";

import {
  addWordToDeck,
  createDeckAndAddSavedWord,
  deleteSavedWord,
} from "@/app/dashboard/actions";
import { SavedWordEditorModal } from "@/components/dashboard/SavedWordEditorModal";
import { WordPronounceButton } from "@/components/dashboard/WordPronounceButton";
import {
  YoutubeSessionPlayer,
  type YoutubeSessionPlayerHandle,
} from "@/components/dashboard/YoutubeSessionPlayer";
import type { TtsBackend } from "@/lib/tts/backend";
import { formatSecondsAsTimecode } from "@/lib/timecode";
import { playbackSegmentForWord } from "@/lib/watchSegment";
import type { SavedWordRow } from "@/lib/types";
import {
  ExternalLink,
  ListPlus,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export type StudyDeckLite = { id: string; name: string };

type Props = {
  displayTitle: string;
  sourceUrl: string | null;
  youtubeVideoId: string | null;
  words: SavedWordRow[];
  decks: StudyDeckLite[];
  ttsBackend: TtsBackend;
};

export function WatchSessionClient({
  displayTitle,
  sourceUrl,
  youtubeVideoId,
  words,
  decks,
  ttsBackend,
}: Props) {
  const router = useRouter();
  const sorted = useMemo(
    () =>
      [...words].sort((a, b) => {
        const ta = a.media_time_seconds;
        const tb = b.media_time_seconds;
        if (ta != null && tb != null && ta !== tb) return ta - tb;
        if (ta != null && tb == null) return -1;
        if (ta == null && tb != null) return 1;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }),
    [words],
  );

  const initialSeg = useMemo(() => {
    const first = sorted[0];
    return first ? playbackSegmentForWord(first) : { start: 0, end: 4 };
  }, [sorted]);

  const ytPlayerRef = useRef<YoutubeSessionPlayerHandle>(null);
  const [activeWordId, setActiveWordId] = useState<string | null>(null);
  const [editingWord, setEditingWord] = useState<SavedWordRow | null>(null);
  const [deckMenu, setDeckMenu] = useState<
    { wordId: string; mode: "list" | "create" } | null
  >(null);
  const [newDeckName, setNewDeckName] = useState("");
  const [deckBusyId, setDeckBusyId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const deckMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!deckMenu) return;
    function onDocMouseDown(e: MouseEvent) {
      const el = deckMenuRef.current;
      if (el && !el.contains(e.target as Node)) {
        setDeckMenu(null);
        setNewDeckName("");
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [deckMenu]);

  function seekToWord(w: SavedWordRow) {
    const { start, end } = playbackSegmentForWord(w);
    setActiveWordId(w.id);
    ytPlayerRef.current?.playSegment(start, end);
    requestAnimationFrame(() => {
      document
        .getElementById("watch-session-player")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function onAddToDeck(deckId: string, savedWordId: string) {
    setDeckBusyId(savedWordId);
    const r = await addWordToDeck(deckId, savedWordId);
    setDeckBusyId(null);
    if ("error" in r) {
      window.alert(r.error);
      return;
    }
    setDeckMenu(null);
    setNewDeckName("");
    router.refresh();
  }

  async function onCreateDeckAndAdd(savedWordId: string) {
    const name = newDeckName.trim();
    if (!name) {
      window.alert("Enter a deck name.");
      return;
    }
    setDeckBusyId(savedWordId);
    const r = await createDeckAndAddSavedWord({ name, savedWordId });
    setDeckBusyId(null);
    if ("error" in r) {
      window.alert(r.error);
      return;
    }
    setDeckMenu(null);
    setNewDeckName("");
    router.refresh();
  }

  async function onDeleteWord(id: string) {
    if (
      !window.confirm(
        "Delete this saved word? This cannot be undone.",
      )
    ) {
      return;
    }
    setDeleteBusyId(id);
    const r = await deleteSavedWord(id);
    setDeleteBusyId(null);
    if ("error" in r) {
      window.alert(r.error);
      return;
    }
    setEditingWord((cur) => (cur?.id === id ? null : cur));
    setDeckMenu(null);
    setNewDeckName("");
    router.refresh();
  }

  return (
    <>
      <SavedWordEditorModal
        word={editingWord}
        open={editingWord !== null}
        onClose={() => setEditingWord(null)}
        ttsBackend={ttsBackend}
      />
      <div className="w-full min-w-0 max-w-full space-y-8">
        <div className="w-full min-w-0">
          <Link
            href="/dashboard/watch"
            className="gm-link text-[12px] font-semibold uppercase tracking-[0.06em]"
          >
            ← Watch history
          </Link>
          <h1 className="gm-heading mt-3 text-[22px] leading-[1.2] sm:text-[28px]">
            {displayTitle}
          </h1>
          {sourceUrl ? (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="gm-link mt-2 inline-flex max-w-full items-center gap-1 truncate text-[13px]"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Open original page
            </a>
          ) : null}
        </div>

        {youtubeVideoId ? (
          <div
            id="watch-session-player"
            className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border-2 border-pitch-black bg-pitch-black"
          >
            <YoutubeSessionPlayer
              ref={ytPlayerRef}
              videoId={youtubeVideoId}
              title={displayTitle}
              initialStart={initialSeg.start}
              initialEnd={initialSeg.end}
            />
          </div>
        ) : (
          <div
            id="watch-session-player"
            className="gm-card border-dashed px-5 py-8 text-left text-[14px] text-graphite-border"
          >
            No inline preview for this source. Open the page below and seek by
            time if your player allows it.
          </div>
        )}

        <section className="w-full min-w-0 max-w-full">
          <h2 className="text-[16px] font-semibold text-pitch-black">
            Words in this session
          </h2>
          <p className="mt-1 text-[13px] text-graphite-border">
            Row = play clip. Deck / edit / delete: hover on desktop, always on
            mobile.
          </p>

          <ul className="mt-4 w-full min-w-0 max-w-full divide-y divide-graphite-border overflow-hidden rounded-2xl border border-graphite-border p-0">
            {sorted.map((w) => {
              const { start, end } = playbackSegmentForWord(w);
              const isActive = activeWordId === w.id;
              const deckMenuOpen = deckMenu?.wordId === w.id;
              const deckCreateOpen =
                deckMenuOpen && deckMenu?.mode === "create";

              return (
                <li
                  key={w.id}
                  data-active={isActive ? "true" : "false"}
                  className="group relative w-full min-w-0 bg-white transition-colors hover:bg-marketplace-gray/80 data-[active=true]:bg-marketplace-gray/60"
                >
                  <div className="flex w-full min-w-0 flex-col sm:flex-row sm:items-stretch">
                    <div className="min-w-0 w-full flex-1">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => seekToWord(w)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            seekToWord(w);
                          }
                        }}
                        className="flex min-w-0 w-full flex-1 cursor-pointer flex-col gap-1 px-4 py-3 text-left sm:w-auto sm:flex-row sm:flex-nowrap sm:items-start sm:gap-x-4"
                      >
                      <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[12px] tabular-nums text-graphite-border sm:min-w-36">
                        <Play
                          className="h-3.5 w-3.5 shrink-0 text-pitch-black"
                          aria-hidden
                        />
                        <span>
                          {formatSecondsAsTimecode(start)}-
                          {formatSecondsAsTimecode(end)}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center sm:min-w-10">
                        <WordPronounceButton
                          word={w.word}
                          langHint={w.source_language ?? w.language}
                          ttsBackend={ttsBackend}
                          iconSize={16}
                          className="p-2"
                        />
                      </span>
                      <span className="min-w-0 font-semibold text-pitch-black sm:w-32 sm:shrink-0">
                        {w.word}
                      </span>
                      <span className="min-w-0 text-[14px] text-graphite-border sm:w-44 sm:shrink-0">
                        {w.translation ?? "-"}
                      </span>
                      <span className="min-w-0 text-[13px] leading-snug text-graphite-border sm:flex-1">
                        {w.context_sentence ? (
                          <span className="line-clamp-2">{w.context_sentence}</span>
                        ) : (
                          "-"
                        )}
                      </span>
                      </div>
                    </div>

                    <div
                      className={[
                        "relative flex w-full shrink-0 items-center justify-end gap-0.5 border-t border-graphite-border px-3 py-3 sm:w-auto sm:border-t-0 sm:pl-1 sm:pr-3",
                        "transition-opacity duration-150",
                        "max-sm:pointer-events-auto max-sm:opacity-100",
                        "pointer-events-none opacity-0 sm:pointer-events-none sm:opacity-0",
                        "sm:group-hover:pointer-events-auto sm:group-hover:opacity-100",
                        "sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100",
                        deckMenuOpen ? "pointer-events-auto opacity-100" : "",
                      ].join(" ")}
                    >
                      <div
                        className="relative"
                        ref={deckMenuOpen ? deckMenuRef : undefined}
                      >
                        <button
                          type="button"
                          disabled={deckBusyId === w.id}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6 disabled:opacity-40"
                          aria-expanded={deckMenuOpen}
                          aria-haspopup="true"
                          aria-label="Add to deck"
                          title="Add to deck"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewDeckName("");
                            setDeckMenu((cur) => {
                              if (cur?.wordId === w.id) return null;
                              return { wordId: w.id, mode: "list" };
                            });
                          }}
                        >
                          <ListPlus className="h-4 w-4" aria-hidden />
                        </button>
                        {deckMenuOpen ? (
                          <ul
                            className="absolute top-full right-0 z-20 mt-1 min-w-52 max-w-72 overflow-hidden rounded-xl border border-graphite-border bg-white py-1 shadow-lg"
                            role="menu"
                          >
                            {deckCreateOpen ? (
                              <li className="px-3 py-2">
                                <label
                                  className="gm-label"
                                  htmlFor={`new-deck-${w.id}`}
                                >
                                  New deck name
                                </label>
                                <input
                                  id={`new-deck-${w.id}`}
                                  type="text"
                                  className="gm-input mt-1 py-2 text-[13px]"
                                  value={newDeckName}
                                  autoFocus
                                  placeholder="e.g. Episode 3 vocab"
                                  disabled={deckBusyId === w.id}
                                  onChange={(e) =>
                                    setNewDeckName(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      void onCreateDeckAndAdd(w.id);
                                    }
                                  }}
                                />
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={deckBusyId === w.id}
                                    className="gm-btn-primary gm-btn-primary--sm disabled:opacity-45"
                                    onClick={() =>
                                      void onCreateDeckAndAdd(w.id)
                                    }
                                  >
                                    {deckBusyId === w.id
                                      ? "Creating…"
                                      : "Create & add"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deckBusyId === w.id}
                                    className="gm-btn-outline-pill text-[12px]"
                                    onClick={() => {
                                      setNewDeckName("");
                                      setDeckMenu({
                                        wordId: w.id,
                                        mode: "list",
                                      });
                                    }}
                                  >
                                    Back
                                  </button>
                                </div>
                              </li>
                            ) : (
                              <>
                                <li role="presentation">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="w-full px-3 py-2 text-left text-[13px] font-semibold text-pitch-black hover:bg-marketplace-gray"
                                    onClick={() => {
                                      setNewDeckName("");
                                      setDeckMenu({
                                        wordId: w.id,
                                        mode: "create",
                                      });
                                    }}
                                  >
                                    New deck…
                                  </button>
                                </li>
                                {decks.length > 0 ? (
                                  <li
                                    className="mx-2 my-1 h-px bg-graphite-border"
                                    role="separator"
                                    aria-hidden
                                  />
                                ) : null}
                                {decks.map((d) => (
                                  <li key={d.id} role="presentation">
                                    <button
                                      type="button"
                                      role="menuitem"
                                      disabled={deckBusyId === w.id}
                                      className="w-full px-3 py-2 text-left text-[13px] text-pitch-black hover:bg-marketplace-gray disabled:opacity-45"
                                      onClick={() =>
                                        void onAddToDeck(d.id, w.id)
                                      }
                                    >
                                      {d.name}
                                    </button>
                                  </li>
                                ))}
                              </>
                            )}
                          </ul>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-pitch-black/6"
                        aria-label="Edit word"
                        title="Edit word"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeckMenu(null);
                          setNewDeckName("");
                          setEditingWord(w);
                        }}
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                      </button>

                      <button
                        type="button"
                        disabled={deleteBusyId === w.id}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-pitch-black transition-colors hover:bg-red-500/10 hover:text-red-800 disabled:opacity-45"
                        aria-label="Delete word"
                        title="Delete word"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeckMenu(null);
                          setNewDeckName("");
                          void onDeleteWord(w.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
