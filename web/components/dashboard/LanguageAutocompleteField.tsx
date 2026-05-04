"use client";

import { LANGUAGE_AUTOCOMPLETE_OPTIONS } from "@/lib/languageOptions";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function filterOptions(query: string) {
  const q = query.trim();
  if (!q) return LANGUAGE_AUTOCOMPLETE_OPTIONS.slice(0, 80);
  const fq = fold(q);
  const ql = q.toLowerCase();
  return LANGUAGE_AUTOCOMPLETE_OPTIONS.filter(
    (o) =>
      fold(o.label).includes(fq) ||
      o.code.toLowerCase().includes(ql) ||
      fold(o.code).includes(fq),
  ).slice(0, 100);
}

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export function LanguageAutocompleteField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const navigatedWithKeyboard = useRef(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [highlight, setHighlight] = useState(0);

  const filtered = useMemo(() => filterOptions(value), [value]);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setHighlight(0);
  }, [filtered.length, value]);

  function syncMenuPosition() {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom - 8;
    const maxHeight = Math.min(240, Math.max(120, spaceBelow));
    setMenuPos({
      top: r.bottom + 4,
      left: r.left,
      width: r.width,
      maxHeight,
    });
  }

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    syncMenuPosition();
    const onScrollOrResize = () => syncMenuPosition();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t)) return;
      if (listRef.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  function pick(code: string) {
    navigatedWithKeyboard.current = false;
    onChange(code);
    setOpen(false);
    inputRef.current?.focus();
  }

  const listboxId = `${id}-listbox`;

  const dropdown =
    mounted && open && menuPos && filtered.length > 0
      ? createPortal(
      <ul
        ref={listRef}
        id={listboxId}
        role="listbox"
        className="fixed z-[400] overflow-y-auto rounded-lg border border-graphite-border bg-light-linen py-1 shadow-lg"
        style={{
          top: menuPos.top,
          left: menuPos.left,
          width: menuPos.width,
          maxHeight: menuPos.maxHeight,
        }}
      >
        {filtered.map((o, i) => (
          <li key={o.code} role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={highlight === i}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-[14px] hover:bg-marketplace-gray ${
                highlight === i ? "bg-marketplace-gray" : ""
              }`}
              onMouseEnter={() => setHighlight(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o.code);
              }}
            >
              <span className="text-pitch-black">{o.label}</span>
              <span className="shrink-0 font-mono text-[12px] text-graphite-border">
                {o.code}
              </span>
            </button>
          </li>
        ))}
      </ul>,
          document.body,
        )
      : null;

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <label className="gm-label" htmlFor={id}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        className="gm-input"
        value={value}
        onChange={(e) => {
          navigatedWithKeyboard.current = false;
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          queueMicrotask(syncMenuPosition);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            setOpen(true);
            return;
          }
          if (!open || filtered.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            navigatedWithKeyboard.current = true;
            setHighlight((h) => Math.min(h + 1, filtered.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            navigatedWithKeyboard.current = true;
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter") {
            if (!navigatedWithKeyboard.current) return;
            const opt = filtered[highlight];
            if (opt) {
              e.preventDefault();
              navigatedWithKeyboard.current = false;
              pick(opt.code);
            }
          }
        }}
      />
      {dropdown}
    </div>
  );
}
