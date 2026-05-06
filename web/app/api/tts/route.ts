import { createClient } from "@/lib/supabase/server";
import {
  inferUtteranceLang,
  primaryLanguageCode,
} from "@/lib/tts/utteranceLang";
import { NextResponse } from "next/server";

/** Keeps requests cheap; raise if you need longer phrases. */
const MAX_CHARS = 500;
const DEFAULT_LEBANESE_ELEVENLABS_VOICE_ID = "IYnFszSKzmym2OstwHS0";
const DEFAULT_SYRIAN_ELEVENLABS_VOICE_ID = "Wim44P0dU9HtjyzNnFsv";
const DEFAULT_PALESTINIAN_ELEVENLABS_VOICE_ID = "drMurExmkWVIH5nW8snR";
const DEFAULT_EGYPTIAN_ELEVENLABS_VOICE_ID = "L10lEremDiJfPicq5CPh";
const DEFAULT_JORDANIAN_ELEVENLABS_VOICE_ID = "jAAHNNqlbAX9iWjJPEtE";

function elevenLabsVoiceIdForArabicLocale(locale: string | undefined): string {
  const l = (locale ?? "").toLowerCase();
  if (l === "ar-eg") {
    return (
      process.env.ELEVENLABS_AR_EG_VOICE_ID?.trim() ??
      DEFAULT_EGYPTIAN_ELEVENLABS_VOICE_ID
    );
  }
  if (l === "ar-sy") {
    return (
      process.env.ELEVENLABS_AR_SY_VOICE_ID?.trim() ??
      DEFAULT_SYRIAN_ELEVENLABS_VOICE_ID
    );
  }
  if (l === "ar-ps") {
    return (
      process.env.ELEVENLABS_AR_PS_VOICE_ID?.trim() ??
      DEFAULT_PALESTINIAN_ELEVENLABS_VOICE_ID
    );
  }
  if (l === "ar-jo") {
    return (
      process.env.ELEVENLABS_AR_JO_VOICE_ID?.trim() ??
      DEFAULT_JORDANIAN_ELEVENLABS_VOICE_ID
    );
  }
  return (
    process.env.ELEVENLABS_AR_LB_VOICE_ID?.trim() ??
    DEFAULT_LEBANESE_ELEVENLABS_VOICE_ID
  );
}

function arabicInstructionsForLocale(locale: string | undefined): string {
  const l = (locale ?? "").toLowerCase();
  if (l === "ar-eg") {
    return "Speak in natural Egyptian Arabic (ar-EG) with clear pronunciation.";
  }
  if (l === "ar-sa") {
    return "Speak in natural Saudi/Gulf Arabic (ar-SA) with clear pronunciation.";
  }
  if (l === "ar-ae") {
    return "Speak in natural Emirati Arabic (ar-AE) with clear pronunciation.";
  }
  if (l === "ar-iq") {
    return "Speak in natural Iraqi Arabic (ar-IQ) with clear pronunciation.";
  }
  if (l === "ar-sy") {
    return "Speak in natural Syrian Arabic (ar-SY) with clear pronunciation.";
  }
  if (l === "ar-lb") {
    return "Speak in natural Lebanese Arabic (ar-LB) with clear pronunciation.";
  }
  if (l === "ar-jo") {
    return "Speak in natural Jordanian Arabic (ar-JO) with clear pronunciation.";
  }
  if (l === "ar-ps") {
    return "Speak in natural Palestinian Arabic (ar-PS) with clear pronunciation.";
  }
  if (l === "ar-ma") {
    return "Speak in natural Moroccan Arabic (ar-MA) with clear pronunciation.";
  }
  if (l === "ar-tn") {
    return "Speak in natural Tunisian Arabic (ar-TN) with clear pronunciation.";
  }
  if (l === "ar-dz") {
    return "Speak in natural Algerian Arabic (ar-DZ) with clear pronunciation.";
  }
  return "Speak in natural Modern Standard Arabic with clear pronunciation.";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const elevenApiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const useArabicElevenLabs =
    !!elevenApiKey &&
    (bcp47?.toLowerCase() === "ar-lb" || langPrimary === "ar");
  if (useArabicElevenLabs && elevenApiKey) {
    const voiceId = elevenLabsVoiceIdForArabicLocale(bcp47);
    const elevenRes = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": elevenApiKey,
          Accept: "audio/mpeg",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text,
          model_id: process.env.ELEVENLABS_MODEL_ID?.trim() ?? "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
          },
        }),
      },
    );

    if (elevenRes.ok) {
      const buf = await elevenRes.arrayBuffer();
      return new NextResponse(buf, {
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    const detail = await elevenRes.text().catch(() => "");
    console.error(
      "ElevenLabs TTS error; falling back to OpenAI",
      elevenRes.status,
      detail,
    );
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "TTS not configured" }, { status: 503 });
  }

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
      payload.instructions = arabicInstructionsForLocale(bcp47);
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
