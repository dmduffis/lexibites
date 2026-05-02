"use client";

import { useState, useMemo } from "react";
import { WordCard } from "@/components/word-card";
import { SearchInput } from "@/components/search-input";

interface Word {
  id: string;
  word: string;
  translation: string | null;
  context_sentence: string | null;
  language: string | null;
  created_at: string;
  video_title: string | null;
}

interface WordBankClientProps {
  initialWords: Word[];
}

export function WordBankClient({ initialWords }: WordBankClientProps) {
  const [words, setWords] = useState(initialWords);
  const [search, setSearch] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"recent" | "alphabetical">("recent");

  // Get unique languages
  const languages = useMemo(() => {
    const langs = new Set(words.map((w) => w.language).filter(Boolean));
    return Array.from(langs).sort();
  }, [words]);

  // Filter and sort words
  const filteredWords = useMemo(() => {
    let result = [...words];

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (w) =>
          w.word.toLowerCase().includes(searchLower) ||
          w.translation?.toLowerCase().includes(searchLower) ||
          w.context_sentence?.toLowerCase().includes(searchLower)
      );
    }

    // Filter by language
    if (selectedLanguage) {
      result = result.filter((w) => w.language === selectedLanguage);
    }

    // Sort
    if (sortBy === "alphabetical") {
      result.sort((a, b) => a.word.localeCompare(b.word));
    } else {
      result.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    return result;
  }, [words, search, selectedLanguage, sortBy]);

  const handleDelete = async (id: string) => {
    // Optimistic update
    setWords((prev) => prev.filter((w) => w.id !== id));

    try {
      const response = await fetch(`/api/words/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        // Revert on error
        setWords(initialWords);
      }
    } catch {
      // Revert on error
      setWords(initialWords);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Word Bank</h1>
        <p className="mt-1 text-muted-foreground">
          Browse and manage all your saved vocabulary words.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search words..."
          />
        </div>
        <div className="flex items-center gap-3">
          {/* Language Filter */}
          <select
            value={selectedLanguage || ""}
            onChange={(e) => setSelectedLanguage(e.target.value || null)}
            className="rounded-lg border border-border bg-secondary px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">All Languages</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "recent" | "alphabetical")}
            className="rounded-lg border border-border bg-secondary px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="recent">Most Recent</option>
            <option value="alphabetical">Alphabetical</option>
          </select>
        </div>
      </div>

      {/* Word Count */}
      <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-4 py-3">
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{filteredWords.length}</span> of{" "}
          <span className="font-medium text-foreground">{words.length}</span> words
        </p>
        {(search || selectedLanguage) && (
          <button
            onClick={() => {
              setSearch("");
              setSelectedLanguage(null);
            }}
            className="text-sm text-primary hover:text-primary/80"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Words Grid */}
      {filteredWords.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
            <svg
              className="h-8 w-8 text-muted-foreground"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
          </div>
          <h3 className="mt-4 text-lg font-medium text-foreground">
            {search || selectedLanguage ? "No matching words" : "No words yet"}
          </h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {search || selectedLanguage
              ? "Try adjusting your search or filters to find what you're looking for."
              : "Start saving words from videos using the LexiBites browser extension."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWords.map((word) => (
            <WordCard key={word.id} word={word} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
