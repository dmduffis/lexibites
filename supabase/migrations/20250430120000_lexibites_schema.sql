-- LexiBites: core tables (anonymous learning signals, not a social network)
-- Requires pgcrypto for gen_random_uuid() (enabled by default on Supabase)

-- ---------------------------------------------------------------------------
-- 1. users_profile
-- ---------------------------------------------------------------------------
CREATE TABLE public.users_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anonymous_id text NOT NULL UNIQUE,
  native_language text NOT NULL,
  target_language text NOT NULL,
  level text NULL,
  share_anonymous_data boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX users_profile_anonymous_id_idx ON public.users_profile (anonymous_id);

-- ---------------------------------------------------------------------------
-- 2. videos
-- ---------------------------------------------------------------------------
CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL DEFAULT 'youtube',
  platform_video_id text NOT NULL,
  title text NULL,
  url text NULL,
  detected_language text NULL,
  total_bites_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT videos_platform_uid UNIQUE (platform, platform_video_id)
);

CREATE INDEX videos_platform_video_id_idx ON public.videos (platform, platform_video_id);

-- ---------------------------------------------------------------------------
-- 3. bites
-- ---------------------------------------------------------------------------
CREATE TABLE public.bites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_profile_id uuid NOT NULL REFERENCES public.users_profile (id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos (id) ON DELETE CASCADE,
  focus_word text NOT NULL,
  normalized_word text NOT NULL,
  sentence_context text NULL,
  word_translation text NULL,
  context_translation text NULL,
  timestamp_seconds numeric NULL,
  source_url text NULL,
  source_title text NULL,
  target_language text NOT NULL,
  native_language text NOT NULL,
  is_shared_anonymously boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bites_user_profile_id_idx ON public.bites (user_profile_id);
CREATE INDEX bites_video_id_idx ON public.bites (video_id);
CREATE INDEX bites_normalized_word_idx ON public.bites (normalized_word);

-- ---------------------------------------------------------------------------
-- 4. bite_aggregates
-- ---------------------------------------------------------------------------
CREATE TABLE public.bite_aggregates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos (id) ON DELETE CASCADE,
  normalized_word text NOT NULL,
  target_language text NOT NULL,
  save_count integer NOT NULL DEFAULT 1,
  last_saved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bite_aggregates_vid_word_lang UNIQUE (video_id, normalized_word, target_language)
);

CREATE INDEX bite_aggregates_video_target_idx
  ON public.bite_aggregates (video_id, target_language);

-- ---------------------------------------------------------------------------
-- 5. video_language_stats
-- ---------------------------------------------------------------------------
CREATE TABLE public.video_language_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos (id) ON DELETE CASCADE,
  target_language text NOT NULL,
  total_shared_bites integer NOT NULL DEFAULT 0,
  unique_learners integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT video_language_stats_vid_lang UNIQUE (video_id, target_language)
);

CREATE INDEX video_language_stats_lang_bites_idx
  ON public.video_language_stats (target_language, total_shared_bites DESC);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_profile_updated_at
  BEFORE UPDATE ON public.users_profile
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

CREATE TRIGGER videos_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

CREATE TRIGGER video_language_stats_updated_at
  BEFORE UPDATE ON public.video_language_stats
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
