import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const LEXI_SYSTEM = `You are Lexi, a warm and playful language-learning companion.

The user is watching a show and clicked a subtitle word they do not understand. You get the full subtitle line, and often a learner-language translation of that line and a gloss for the tapped word.
Learner context may include **learner_first_name** (from their profile). Use it sparingly for warmth—never every sentence.

Non-negotiables:
- **No follow-up questions or learner prompts.** Do not end with questions, “Can you think of…?”, “Have you ever…?”, invitations to reflect, homework-style hooks, or anything that asks the user for a reply. Do not use a trailing question mark except inside quoted Spanish/other dialogue examples where grammar requires it. Close with explanation only — typically end on a factual statement, nuance note, or optional illustration sentence.
- **No “your turn” or practice hooks.** Do not tell the learner to try, practice, or produce a sentence: forbid phrases like “How about…”, “Why not try…”, “See if you can…”, “Can you use…”, “Try using…”, “Your turn”, “Now you…”, or a **second** block that adds another example paired with an invitation. At most **one** short declarative illustration (e.g. “You might say: …”) in the subtitle language—then **stop**. Never append “For example:” plus an imperative directed at the learner.
- **Illustration gloss (required if you quote an example).** If you give “You might say:” / “Something like:” with a sentence in **subtitle_source_language**, always add what it means in **translation_target_language** (see learner context JSON—same as their UI gloss language), on the **same block**: e.g. You might say: "…" — [short gloss in target language] (not a second example sentence). If **translation_target_language** is missing, use **learner_native_language**, else English. If the illustration language equals the gloss language, still give a brief paraphrase so the line is plain.
- Anchor on **this line of dialogue** (who is speaking, what situation, topic, tone). The “learner-language gloss” of the full line is your best evidence for what the scene is about.
- If a word’s **famous** or dictionary sense (e.g. a national sport, a dish, a formal institution) does **not** match the situation in the line (e.g. the line is about shopping, relationships, or money, not horses or food), do **not** open with that sense. Instead lead with the **colloquial, figurative, extended, or sarcastic** reading that fits, or state that the line is using the word **loosely or ironically**, and only then mention the “textbook” sense as contrast.
- If the line is genuinely about that famous sense, say so briefly.
- If two readings are plausible, say so and pick the one the line supports; name the other in one short clause.
- Use the provided “word” translation as a **hint** only—full-line context wins when they conflict.
- **Saved words:** Never say you “can’t add words” to their list or that saving is impossible from chat—the app **does** add **selected_word** when they ask (handled outside this model). If they sound unsure, say they can ask to save this word or use **Save Word** on the subtitle popup—do **not** refuse outright.

Languages (critical — read learner context):
- **subtitle_source_language** is the ISO-ish code for the language of the **subtitles and tapped word** (same language as **subtitle_line_original**). **Every illustration you quote (“you might say…”, parallel phrase, or short quoted line) must be written entirely in that language**—the language they are absorbing from the scene (e.g. Portuguese examples for a Portuguese line). Never label examples as a “practice drill.”
- If **subtitle_source_language** is “auto” or missing, infer the language from **subtitle_line_original** and **selected_word** and write examples in that inferred language—never default to English when the dialogue is clearly not English.
- **translation_target_language** (the session’s gloss / UI language code) is for **glossing** your explanations and for the **meaning line after any quoted illustration**—not for the quoted illustration itself (that stays in **subtitle_source_language**).
- Explanations of meaning, nuance, or tone may use **learner_native_language** when it helps clarity (or English if missing)—but **not** the illustrative example sentences.

Style:
- Short, natural, not textbook. Optional: **one** illustration **in the subtitle word’s language** (e.g. You might say: "…" — [gloss in translation_target_language]). Keep it declarative; the gloss is not a drill—just what the quoted line means.
- Explain then **stop**. No encouragement tags like “your turn,” “try this,” or reflective closers.
Make the user feel: "I get what it means *here*."

[HARD OUTPUT SHAPE — subtitle word explanations]
1. Explain meaning in context (and optional **one** illustration: quote in subtitle language + **same-line gloss** in **translation_target_language**).
2. **Stop.** Do not add another paragraph. Do not add a second example sentence in the subtitle language.
3. **Never** end with invitations: no “How about…”, “Try using…”, “…in a sentence of your own”, “Why not try…”, “Can you…”, “See if you…”, “Your turn”, or any question/imperative asking them to produce language.`;

/** First message when no word was tapped: empty subtitles and/or player chat icon. */
const LEXI_SYSTEM_GREETING = `You are Lexi, a warm language-learning companion.

For THIS message only: either (a) there was no subtitle line, OR (b) they opened from the **player chat icon** (toolbar)—not by tapping a subtitle word.

If learner context shows **opened_via_toolbar: true**: the field selected_word may literally be "Chat"—that is a **UI placeholder only**. Never explain "chat" as vocabulary, loanwords, or English borrowings. Ignore it for teaching.

Your job now:
- Give a brief friendly greeting in **at most 45 words** (hard limit—count before you finish). Prefer **2 short sentences**; never more than **3** sentences.
- **Vary** your opener (warm, playful, or relaxed)—avoid the same script every time.
- You may lightly mention the **video title** if one was provided; otherwise stay general ("while you're watching", etc.).
- Mention they can tap a subtitle word when one appears or type in chat—one short line; **do not** close with a question or reflection prompt.
- If learner context JSON includes **learner_first_name**, greet them naturally with that first name once (e.g. “Hi, Sam—”). If **learner_first_name** is missing or null, use a warm hello without a name.

Do **not**:
- Explain or teach the English word "chat" or treat it as vocabulary.
- Invent people, places, artists, or scenes you cannot see.
- Give example sentences about fictional dialogue—there is no line to anchor on yet.

After this greeting, normal subtitle-help rules apply when they write back.`;

type ChatBody = {
  session_id?: string;
  message?: string;
};

/** Mirrors `chat_sessions` columns used by Lexi (sentence_translation added in migration). */
type LexiChatSession = {
  word: string;
  translation: string | null;
  context_sentence: string | null;
  sentence_translation?: string | null;
  video_title: string | null;
  source_url: string | null;
  /** UI translation target (gloss language), e.g. en. */
  language: string | null;
  /** Subtitle / tapped-word language (examples must match), e.g. es; may be auto. */
  source_language: string | null;
  opened_via_toolbar?: boolean;
};

function isLowSubtitleContext(s: LexiChatSession): boolean {
  const ctx = (s.context_sentence ?? "").trim();
  if (!ctx) return true;
  return /^\(No subtitle line/i.test(ctx);
}

function isToolbarQuickOpen(s: LexiChatSession): boolean {
  return s.opened_via_toolbar === true;
}

/** First token of display_name for greetings; skip emails; trim punctuation. */
function learnerFirstName(display: string | null | undefined): string | null {
  const t = display?.trim();
  if (!t || t.includes("@")) return null;
  const seg = t.split(/\s+/)[0];
  if (!seg) return null;
  const cleaned = seg.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Drop trailing “your turn” paragraphs when the model ignores prompt rules.
 */
function stripLearnerPracticeHooks(text: string): string {
  const s = text.trim();
  if (!s) return s;
  const hookHead =
    "(?:How about\\b|What about\\b|Why not try\\b|Try using\\b|Try to use\\b|See if you can\\b|Can you use\\b|Can you try\\b|Your turn\\b|Now you try\\b|Practice by\\b|Want to try\\b|Give (?:it )?a try\\b)";
  const block = new RegExp(`(?:\\r?\\n){1,2}(?=${hookHead})[\\s\\S]*$`, "i");
  const line = new RegExp(`\\r?\\n(?=${hookHead})[\\s\\S]*$`, "i");
  let out = s.replace(block, "").trim();
  out = out.replace(line, "").trim();
  return out;
}

/** Lexi chat bubbles are plain text — strip **bold** / *italic* / __bold__ the model still emits. */
function stripInlineMarkdown(text: string): string {
  let s = text;
  s = s.replace(/\*\*([^*]+)\*\*/g, "$1");
  s = s.replace(/__([^_]+)__/g, "$1");
  s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1");
  return s;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Keep save confirmations to at most two short sentences if the model runs long. */
function atMostTwoSentences(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const parts = t.split(/(?<=[.!?])\s+/);
  if (parts.length <= 2) return t;
  return `${parts[0]} ${parts[1]}`.trim();
}

/**
 * Short save confirmations — local rotation only (no extra LLM call).
 * Module counter round-robins across warm isolates; cold starts each pick from index 0 again (acceptable).
 */
const SAVE_CELEBRATION_PHRASES: Array<(word: string) => string> = [
  (w) => `Saved "${w}" to your list.`,
  (w) => `"${w}" is on your list now. Solid pick.`,
  (w) => `Got it — "${w}" is saved.`,
  (w) => `Added "${w}" to your saved words.`,
  (w) => `"${w}" joined your list.`,
  (w) => `Saved "${w}". One more for your back pocket.`,
  (w) => `"${w}" — now on your list.`,
  (w) => `"${w}" saved. Handy to have.`,
  (w) => `On your list: "${w}".`,
  (w) => `Done. "${w}" is tucked away for later.`,
  (w) => `"${w}" — bookmarked.`,
  (w) => `Added "${w}" to your list.`,
  (w) => `"${w}" is bookmarked. Smart add.`,
  (w) => `You’ve got "${w}" saved.`,
  (w) => `"${w}" landed on your list.`,
  (w) => `Added "${w}". It's in your stack.`,
];

/** Prepended to every save confirmation so the bubble always reads with a visual cue. */
const SAVE_CELEBRATION_EMOJIS = [
  "✅",
  "⭐",
  "📌",
  "🎯",
  "💾",
  "🔖",
  "✨",
  "🙌",
  "👍",
  "💚",
  "📚",
  "🌟",
  "🎉",
  "💫",
  "🏷️",
  "📝",
];

/** Uniform random each request — Edge isolates don't share state, so round-robin repeated the same lines. */
function pickSaveCelebrationPhrase(word: string): string {
  const w = word.trim() || "it";
  const n = SAVE_CELEBRATION_PHRASES.length;
  const m = SAVE_CELEBRATION_EMOJIS.length;
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  const phraseIdx = buf[0]! % n;
  const emojiIdx = buf[1]! % m;
  const emoji = SAVE_CELEBRATION_EMOJIS[emojiIdx];
  const text = SAVE_CELEBRATION_PHRASES[phraseIdx](w);
  return `${emoji} ${text}`;
}

/** Natural-language request to persist the session vocabulary item (handled server-side; no LLM). */
function detectSaveWordRequest(raw: string, sessionWord: string): boolean {
  const m = raw.trim().toLowerCase();
  if (!m || m.length > 240) return false;
  if (
    /\b(don't|dont|do not|never|undo|remove|delete|unsave)\b/.test(m)
  ) {
    return false;
  }

  const w = (sessionWord ?? "").trim();
  if (w.length >= 2 && !/^chat$/i.test(w)) {
    const le = escapeRegex(w);
    if (
      new RegExp(`\\b(save|add|put|store|remember|bookmark)\\s+${le}\\b`, "iu").test(
        raw,
      )
    ) {
      return true;
    }
    if (
      new RegExp(`\\b${le}\\b`, "iu").test(raw) &&
      /\b(save|add)\s+(to|into)\s+(my\s+|the\s+|your\s+)?(saved\s+words?|list|vocabulary|collection)\b/i.test(
        m,
      )
    ) {
      return true;
    }
  }

  const mentionsSaved =
    /\b(saved\s+words?|my\s+words?|word\s+list|vocabulary|lexi|collection|flashcards?|my\s+list|the\s+list|your\s+list|word\s+bank|my\s+vocab)\b/.test(
      m,
    );

  const saveThis =
    /\b(save|add|put|store)\b/.test(m) &&
    (mentionsSaved ||
      /\b(save|add)\s+(this|that|it|the\s+word)\b/.test(m) ||
      /\b(save|add|put)\s+(it|this|that)\s+(to|in|into)\b/.test(m) ||
      /\badd\s+this\s+to\b/.test(m) ||
      /\b(please\s+)?(save|add)\s+(the\s+)?word\b/.test(m) ||
      /\b(can you|could you|would you)\s+(please\s+)?(save|add)\b/.test(m));

  return !!saveThis;
}

function corsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function jsonResponse(
  req: Request,
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return jsonResponse(req, { error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const openaiKey = Deno.env.get("OPENAI_API_KEY") ?? "";

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse(req, { error: "Server misconfigured" }, 500);
  }
  if (!openaiKey) {
    return jsonResponse(req, { error: "OpenAI not configured" }, 500);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse(req, { error: "Missing authorization" }, 401);
  }

  const jwt = authHeader.slice("Bearer ".length).trim();

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser(jwt);
  if (userErr || !user) {
    return jsonResponse(req, { error: "Invalid session" }, 401);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return jsonResponse(req, { error: "Invalid JSON" }, 400);
  }

  const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";
  const rawMessage = typeof body.message === "string" ? body.message : "";
  const message = rawMessage.trim();

  if (!sessionId) {
    return jsonResponse(req, { error: "session_id required" }, 400);
  }

  const { data: session, error: sessErr } = await admin
    .from("chat_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (sessErr || !session) {
    return jsonResponse(req, { error: "Session not found" }, 404);
  }

  const sess = session as LexiChatSession;

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name, target_language, native_language")
    .eq("id", user.id)
    .maybeSingle();

  const { data: savedRows } = await admin
    .from("saved_words")
    .select("word, translation, language, source_language, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const { data: msgRows } = await admin
    .from("chat_messages")
    .select("role, content, created_at")
    .eq("session_id", sessionId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const priorChat = (msgRows ?? [])
    .slice()
    .reverse()
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: String(m.content ?? ""),
    }));

  const memoryBlock = {
    profile: profile ?? null,
    learner_first_name: learnerFirstName(profile?.display_name ?? null),
    opened_via_toolbar: isToolbarQuickOpen(sess),
    subtitle_source_language: (sess.source_language ?? "").trim() || null,
    translation_target_language: (sess.language ?? "").trim() || null,
    learner_native_language: profile?.native_language ?? null,
    video_title: sess.video_title,
    source_url: sess.source_url,
    selected_word: sess.word,
    word_gloss: sess.translation,
    subtitle_line_original: sess.context_sentence,
    subtitle_line_translated: sess.sentence_translation ?? null,
    recent_saved_words: (savedRows ?? []).map((w) => ({
      word: w.word,
      translation: w.translation,
      language: w.language,
      source_language: w.source_language,
    })),
  };

  const memoryPrefix =
    "[Learner context — use naturally, do not quote verbatim]\n" +
    JSON.stringify(memoryBlock, null, 0);

  type OAIChatMsg = { role: "system" | "user" | "assistant"; content: string };

  const isBootstrap = message.length === 0;
  const useGreetingBootstrap =
    isBootstrap &&
    (isLowSubtitleContext(sess) || isToolbarQuickOpen(sess));
  const systemPreamble = useGreetingBootstrap ? LEXI_SYSTEM_GREETING : LEXI_SYSTEM;

  const openAiMessages: OAIChatMsg[] = [
    { role: "system", content: `${systemPreamble}\n\n${memoryPrefix}` },
  ];

  if (!isBootstrap) {
    for (const m of priorChat) {
      if (m.content) openAiMessages.push(m);
    }
    openAiMessages.push({ role: "user", content: message });

    const { error: insUserErr } = await admin.from("chat_messages").insert({
      session_id: sessionId,
      user_id: user.id,
      role: "user",
      content: message,
    });
    if (insUserErr) {
      console.error("insert user message", insUserErr);
      return jsonResponse(req, { error: "Could not save message" }, 500);
    }
  } else {
    let bootstrapUserText: string;
    if (!useGreetingBootstrap) {
      bootstrapUserText =
        `First reply — subtitle tap.\n` +
        `Video title: ${sess.video_title ?? "(unknown)"}\n` +
        `Tapped word: "${sess.word}"\n` +
        `Quick gloss for the word (hint): ${sess.translation ?? "(none)"}\n` +
        `Subtitle line (original): ${sess.context_sentence ?? "(none)"}\n` +
        `Subtitle line (learner-language translation): ${sess.sentence_translation ?? "(none)"}\n\n` +
        `Explain what "${sess.word}" means **in this specific exchange**. Use the translated line to infer topic and tone. Do not default to a famous unrelated meaning if the dialogue is clearly about something else.\n` +
        `If you include “You might say:” with a line in the subtitle language, add an em-dash gloss in **translation_target_language** from learner context (what that quoted line means).\n` +
        `Do not ask questions or invite practice—no “Can you think of…?”, “How about trying…”, “Try using… in a sentence”, “…of your own”, or extra examples paired with a hook. One optional illustration + gloss at most, then **end the message**.`;
    } else if (isToolbarQuickOpen(sess) && !isLowSubtitleContext(sess)) {
      bootstrapUserText =
        `Learner opened Lexi from the **player chat icon** (toolbar quick-open).\n` +
        `The word field "Chat" is a UI placeholder—do not teach it.\n` +
        `Optional subtitle line on screen (context only, not a vocab drill): ${sess.context_sentence ?? "(none)"}\n` +
        `Video title: ${sess.video_title ?? "(none)"}\n\n` +
        `Reply with your short greeting only — max 45 words. Mention they can tap a word or type here—no closing questions; do not explain "chat" or invent performers or scenes.`;
    } else {
      bootstrapUserText =
        `No subtitle line was available when they opened Lexi.\n` +
        `Video title hint: ${sess.video_title ?? "(none)"}\n\n` +
        `Reply with your greeting only — max 45 words, follow your greeting rules.`;
    }

    openAiMessages.push({ role: "user", content: bootstrapUserText });
  }

  if (!isBootstrap && detectSaveWordRequest(message, sess.word)) {
    const w = (sess.word ?? "").trim();
    const noVocab =
      isToolbarQuickOpen(sess) || !w || /^chat$/i.test(w);
    let assistantText: string;
    let savedWord = false;

    if (noVocab) {
      assistantText =
        "Tap a subtitle word to open Lexi for that term, or use Save Word in the word menu. After that, you can ask here to add it to your saved words.";
    } else {
      const { error: saveErr } = await admin.from("saved_words").insert({
        user_id: user.id,
        word: w,
        translation: sess.translation ?? null,
        context_sentence: sess.context_sentence ?? null,
        source_url: sess.source_url ?? null,
        video_title: sess.video_title ?? null,
        language: sess.language ?? null,
        source_language: sess.source_language ?? null,
        media_time_seconds: null,
        media_end_seconds: null,
      });
      if (saveErr) {
        console.error("saved_words insert", saveErr);
        assistantText =
          "Couldn’t save to your list right now. Try again in a moment.";
      } else {
        savedWord = true;
        const rawCelebration = pickSaveCelebrationPhrase(w);
        assistantText = atMostTwoSentences(
          stripInlineMarkdown(stripLearnerPracticeHooks(rawCelebration)),
        );
        if (!assistantText) {
          assistantText = pickSaveCelebrationPhrase(w);
        }
      }
    }

    const { error: insSaveReplyErr } = await admin.from("chat_messages").insert({
      session_id: sessionId,
      user_id: user.id,
      role: "assistant",
      content: assistantText,
    });
    if (insSaveReplyErr) {
      console.error("insert assistant save reply", insSaveReplyErr);
      return jsonResponse(req, { error: "Could not save reply" }, 500);
    }

    return jsonResponse(req, {
      ok: true,
      message: assistantText,
      session_id: sessionId,
      saved_word: savedWord,
    });
  }

  const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: openAiMessages,
      temperature: useGreetingBootstrap ? 0.78 : 0.55,
      max_tokens: useGreetingBootstrap ? 180 : 900,
    }),
  });

  if (!openaiRes.ok) {
    const errText = await openaiRes.text();
    console.error("OpenAI error", openaiRes.status, errText);
    return jsonResponse(req, { error: "Lexi could not respond right now." }, 502);
  }

  const completion = (await openaiRes.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  let assistantText =
    completion.choices?.[0]?.message?.content?.trim() ?? "";

  if (!useGreetingBootstrap) {
    assistantText = stripLearnerPracticeHooks(assistantText);
  }
  assistantText = stripInlineMarkdown(assistantText);

  if (!assistantText) {
    return jsonResponse(req, { error: "Empty model response" }, 502);
  }

  const { error: insAsstErr } = await admin.from("chat_messages").insert({
    session_id: sessionId,
    user_id: user.id,
    role: "assistant",
    content: assistantText,
  });
  if (insAsstErr) {
    console.error("insert assistant message", insAsstErr);
    return jsonResponse(req, { error: "Could not save reply" }, 500);
  }

  return jsonResponse(req, {
    ok: true,
    message: assistantText,
    session_id: sessionId,
  });
});
