"use client";

import { useState } from "react";

interface Word {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  language: string | null;
  created_at: string;
  video_title: string | null;
  mastery_level?: number;
}

interface WordCardProps {
  word: Word;
  onDelete?: (id: string) => void;
}

export function WordCard({ word, onDelete }: WordCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const masteryLevel = word.mastery_level || 0;
  const masteryLabels = ["New", "Learning", "Reviewing", "Mastered"];
  const masteryColors = [
    "bg-muted text-muted-foreground",
    "bg-amber-500/20 text-amber-400",
    "bg-primary/20 text-primary",
    "bg-accent/20 text-accent",
  ];

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    onDelete(word.id);
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:border-primary/50 ${
        isExpanded ? "ring-1 ring-primary/20" : ""
      }`}
    >
      <div
        className="cursor-pointer p-4"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-foreground truncate">
                {word.word}
              </h3>
              {word.language && (
                <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground uppercase">
                  {word.language}
                </span>
              )}
            </div>
            {word.translation && (
              <p className="mt-1 text-sm text-muted-foreground truncate">
                {word.translation}
              </p>
            )}
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${masteryColors[masteryLevel]}`}
          >
            {masteryLabels[masteryLevel]}
          </span>
        </div>

        {/* Progress bar */}
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
            style={{ width: `${(masteryLevel / 3) * 100}%` }}
          />
        </div>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="border-t border-border bg-secondary/30 px-4 py-3 space-y-3">
          {word.context_sentence && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1">
                Context
              </p>
              <p className="text-sm text-foreground leading-relaxed">
                {word.context_sentence}
              </p>
            </div>
          )}

          {word.video_title && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1">
                Source
              </p>
              <p className="text-sm text-muted-foreground">{word.video_title}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              Added {new Date(word.created_at).toLocaleDateString()}
            </p>
            {onDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete();
                }}
                disabled={isDeleting}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
                {isDeleting ? "Removing..." : "Remove"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
