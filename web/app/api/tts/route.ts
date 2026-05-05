import { createClient } from "@/lib/supabase/server";
import {
  inferUtteranceLang,
  primaryLanguageCode,
} from "@/lib/tts/utteranceLang";
import { NextResponse } from "next/server";

/** Keeps requests cheap; raise if you need longer phrases. */
const MAX_CHARS = 500;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "TTS not configured" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text =
    typeof body === "object" &&
    body !== null &&
    "text" in body &&
    typeof (body as { text: unknown }).text === "string"
      ? (body as { text: string }).text.trim()
      : "";

  if (!text.length || text.length > MAX_CHARS) {
    return NextResponse.json({ error: "Invalid text" }, { status: 400 });
  }

  const hintFromClient =
    typeof body === "object" &&
    body !== null &&
    "language" in body &&
    typeof (body as { language: unknown }).language === "string"
      ? (body as { language: string }).language.trim()
      : "";

  const bcp47 = inferUtteranceLang(text, hintFromClient || null);
  const langPrimary = primaryLanguageCode(bcp47);

  const model =
    process.env.OPENAI_TTS_MODEL?.trim() ?? "gpt-4o-mini-tts";
  const voice = process.env.OPENAI_TTS_VOICE?.trim() ?? "alloy";

  const payload: Record<string, unknown> = {
    model,
    input: text,
    voice,
    response_format: "mp3",
  };

  const useGpt4oMiniTts = model.startsWith("gpt-4o-mini-tts");
  if (useGpt4oMiniTts) {
    if (bcp47) {
      payload.language = bcp47;
    } else if (langPrimary) {
      payload.language = langPrimary;
    }
    if (langPrimary === "ar" || bcp47?.startsWith("ar")) {
      payload.instructions =
        "Speak in natural Modern Standard Arabic with clear pronunciation.";
    } else if (bcp47?.toLowerCase() === "pt-br") {
      payload.instructions =
        "Speak in natural Brazilian Portuguese (pt-BR) with a clear Brazilian accent.";
    } else if (bcp47?.toLowerCase() === "pt-pt") {
      payload.instructions =
        "Speak in natural European Portuguese (pt-PT) with a clear Portugal accent.";
    }
  }

  const upstream = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => "");
    console.error("OpenAI TTS error", upstream.status, detail);
    return NextResponse.json({ error: "TTS provider error" }, { status: 502 });
  }

  const buf = await upstream.arrayBuffer();
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
