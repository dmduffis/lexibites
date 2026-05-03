"use client";

import { ArrowUp } from "lucide-react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
};

/**
 * Search composer — Gumroad: bordered planes, black submit (no shadow).
 */
export function LexiComposer({
  value,
  onChange,
  onSubmit,
  placeholder = "Search words…",
  disabled = false,
}: Props) {
  function onKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit?.();
    }
  }

  const sendDisabled = disabled || !value.trim();

  return (
    <div className="w-full">
      <div className="gm-card flex flex-col overflow-hidden p-0">
        <textarea
          className="block min-h-[72px] max-h-40 w-full resize-none border-0 bg-marketplace-gray px-4 py-3 text-[16px] leading-[1.4] text-pitch-black outline-none placeholder:text-graphite-border placeholder:opacity-70 disabled:cursor-not-allowed disabled:opacity-50"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={3}
          aria-label="Search words"
          enterKeyHint="search"
        />
        <div className="flex items-center justify-end border-t border-graphite-border bg-light-linen px-3 py-2">
          <button
            type="button"
            className="gm-btn-primary gm-btn-primary--sm flex h-9 w-9 items-center justify-center !p-0"
            disabled={sendDisabled}
            onClick={() => onSubmit?.()}
            aria-label="Search"
          >
            <ArrowUp size={18} strokeWidth={2.25} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
