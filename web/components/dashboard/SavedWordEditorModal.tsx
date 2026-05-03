"use client";

import { updateSavedWord } from "@/app/dashboard/actions";
import type { SavedWordRow } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = {
  word: SavedWordRow | null;
  open: boolean;
  onClose: () => void;
};

export function SavedWordEditorModal({ word, open, onClose }: Props) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    word: "",
    translation: "",
    context_sentence: "",
    source_language: "",
    language: "",
    video_title: "",
    source_url: "",
  });

  useEffect(() => {
    if (!word) return;
    setForm({
      word: word.word,
      translation: word.translation ?? "",
      context_sentence: word.context_sentence ?? "",
      source_language: word.source_language ?? "",
      language: word.language ?? "",
      video_title: word.video_title ?? "",
      source_url: word.source_url ?? "",
    });
    setErr(null);
  }, [word]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!word) return;
    setPending(true);
    setErr(null);
    const r = await updateSavedWord({
      id: word.id,
      word: form.word,
      translation: form.translation,
      context_sentence: form.context_sentence,
      source_language: form.source_language,
      language: form.language,
      video_title: form.video_title,
      source_url: form.source_url,
    });
    setPending(false);
    if ("error" in r) {
      setErr(r.error);
      return;
    }
    router.refresh();
    onClose();
  }

  if (!open || !word) return null;

  return (
    <div
      className="gm-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="gm-modal-panel p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-word-edit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2
            id="saved-word-edit-title"
            className="text-[20px] font-bold leading-tight tracking-[-0.34px] text-pitch-black"
          >
            Edit saved word
          </h2>
          <button
            type="button"
            className="gm-btn-ghost-pill shrink-0 !px-3 !py-1 text-[14px]"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <label className="gm-label" htmlFor="sw-word">
              Word
            </label>
            <input
              id="sw-word"
              required
              className="gm-input"
              value={form.word}
              onChange={(e) =>
                setForm((f) => ({ ...f, word: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-translation">
              Translation
            </label>
            <input
              id="sw-translation"
              className="gm-input"
              value={form.translation}
              onChange={(e) =>
                setForm((f) => ({ ...f, translation: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-context">
              Context sentence
            </label>
            <textarea
              id="sw-context"
              className="gm-textarea"
              rows={3}
              value={form.context_sentence}
              onChange={(e) =>
                setForm((f) => ({ ...f, context_sentence: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="gm-label" htmlFor="sw-src-lang">
                Subtitle language
              </label>
              <input
                id="sw-src-lang"
                className="gm-input"
                placeholder="e.g. ar, es"
                value={form.source_language}
                onChange={(e) =>
                  setForm((f) => ({ ...f, source_language: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="gm-label" htmlFor="sw-gloss-lang">
                Gloss / UI language
              </label>
              <input
                id="sw-gloss-lang"
                className="gm-input"
                placeholder="e.g. en"
                value={form.language}
                onChange={(e) =>
                  setForm((f) => ({ ...f, language: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-video">
              Video title
            </label>
            <input
              id="sw-video"
              className="gm-input"
              value={form.video_title}
              onChange={(e) =>
                setForm((f) => ({ ...f, video_title: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="gm-label" htmlFor="sw-url">
              Source URL
            </label>
            <input
              id="sw-url"
              type="url"
              className="gm-input"
              value={form.source_url}
              onChange={(e) =>
                setForm((f) => ({ ...f, source_url: e.target.value }))
              }
            />
          </div>

          {err ? (
            <p className="text-[14px] text-red-700" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="submit"
              disabled={pending}
              className="gm-btn-primary disabled:opacity-45"
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              className="gm-btn-outline-pill"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
