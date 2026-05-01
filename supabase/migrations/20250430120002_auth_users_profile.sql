-- Link LexiBites profiles to Supabase Auth (real users) while keeping anonymous installs.

-- ---------------------------------------------------------------------------
-- Schema: auth_user_id on users_profile, anonymous_id optional
-- ---------------------------------------------------------------------------
ALTER TABLE public.users_profile
  ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES auth.users (id) ON DELETE CASCADE;

ALTER TABLE public.users_profile
  ALTER COLUMN anonymous_id DROP NOT NULL;

ALTER TABLE public.users_profile
  ADD CONSTRAINT users_profile_auth_user_id_key UNIQUE (auth_user_id);

ALTER TABLE public.users_profile
  ADD CONSTRAINT users_profile_identity_chk CHECK (
    auth_user_id IS NOT NULL
    OR (
      anonymous_id IS NOT NULL
      AND length(trim(anonymous_id)) >= 8
    )
  );

CREATE INDEX IF NOT EXISTS users_profile_auth_user_id_idx
  ON public.users_profile (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- New auth users → profile row (defaults; app updates languages on next sync)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users_profile (
    auth_user_id,
    anonymous_id,
    native_language,
    target_language,
    share_anonymous_data
  )
  VALUES (NEW.id, NULL, 'en', 'en', false)
  ON CONFLICT (auth_user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RPC: profile upsert (JWT user OR anonymous id)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_or_get_anonymous_user(
  p_anonymous_id text,
  p_native_language text,
  p_target_language text,
  p_level text DEFAULT NULL,
  p_share_anonymous_data boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.users_profile;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.users_profile (
      auth_user_id,
      anonymous_id,
      native_language,
      target_language,
      level,
      share_anonymous_data
    )
    VALUES (
      auth.uid(),
      NULL,
      trim(p_native_language),
      trim(p_target_language),
      NULLIF(trim(p_level), ''),
      COALESCE(p_share_anonymous_data, false)
    )
    ON CONFLICT (auth_user_id) DO UPDATE SET
      native_language = EXCLUDED.native_language,
      target_language = EXCLUDED.target_language,
      level = COALESCE(EXCLUDED.level, public.users_profile.level),
      share_anonymous_data = EXCLUDED.share_anonymous_data,
      updated_at = now()
    RETURNING * INTO r;

    RETURN jsonb_build_object(
      'ok', true,
      'id', r.id,
      'auth_user_id', r.auth_user_id,
      'share_anonymous_data', r.share_anonymous_data,
      'native_language', r.native_language,
      'target_language', r.target_language,
      'level', r.level
    );
  END IF;

  IF p_anonymous_id IS NULL OR length(trim(p_anonymous_id)) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_anonymous_id');
  END IF;

  INSERT INTO public.users_profile (
    anonymous_id, native_language, target_language, level, share_anonymous_data
  )
  VALUES (
    trim(p_anonymous_id),
    trim(p_native_language),
    trim(p_target_language),
    NULLIF(trim(p_level), ''),
    COALESCE(p_share_anonymous_data, false)
  )
  ON CONFLICT (anonymous_id) DO UPDATE SET
    native_language = EXCLUDED.native_language,
    target_language = EXCLUDED.target_language,
    level = COALESCE(EXCLUDED.level, public.users_profile.level),
    share_anonymous_data = EXCLUDED.share_anonymous_data,
    updated_at = now()
  RETURNING * INTO r;

  RETURN jsonb_build_object(
    'ok', true,
    'id', r.id,
    'auth_user_id', r.auth_user_id,
    'share_anonymous_data', r.share_anonymous_data,
    'native_language', r.native_language,
    'target_language', r.target_language,
    'level', r.level
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- RPC: save bite (auth user OR anonymous)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_bite(
  p_anonymous_id text,
  p_native_language text,
  p_target_language text,
  p_level text DEFAULT NULL,
  p_share_anonymous_data boolean DEFAULT false,
  p_platform text DEFAULT 'youtube',
  p_platform_video_id text DEFAULT NULL,
  p_video_title text DEFAULT NULL,
  p_video_url text DEFAULT NULL,
  p_detected_language text DEFAULT NULL,
  p_focus_word text DEFAULT NULL,
  p_sentence_context text DEFAULT NULL,
  p_word_translation text DEFAULT NULL,
  p_context_translation text DEFAULT NULL,
  p_timestamp_seconds numeric DEFAULT NULL,
  p_source_url text DEFAULT NULL,
  p_source_title text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.users_profile;
  v_video public.videos;
  v_normalized text;
  v_bite public.bites;
  v_shared boolean;
BEGIN
  IF p_platform_video_id IS NULL OR length(trim(p_platform_video_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_platform_video_id');
  END IF;
  IF p_focus_word IS NULL OR length(trim(p_focus_word)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_focus_word');
  END IF;

  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.users_profile (
      auth_user_id,
      anonymous_id,
      native_language,
      target_language,
      level,
      share_anonymous_data
    )
    VALUES (
      auth.uid(),
      NULL,
      trim(p_native_language),
      trim(p_target_language),
      NULLIF(trim(p_level), ''),
      COALESCE(p_share_anonymous_data, false)
    )
    ON CONFLICT (auth_user_id) DO UPDATE SET
      native_language = EXCLUDED.native_language,
      target_language = EXCLUDED.target_language,
      level = COALESCE(EXCLUDED.level, public.users_profile.level),
      share_anonymous_data = EXCLUDED.share_anonymous_data,
      updated_at = now()
    RETURNING * INTO v_user;
  ELSE
    IF p_anonymous_id IS NULL OR length(trim(p_anonymous_id)) < 8 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_anonymous_id');
    END IF;

    INSERT INTO public.users_profile (
      anonymous_id, native_language, target_language, level, share_anonymous_data
    )
    VALUES (
      trim(p_anonymous_id),
      trim(p_native_language),
      trim(p_target_language),
      NULLIF(trim(p_level), ''),
      COALESCE(p_share_anonymous_data, false)
    )
    ON CONFLICT (anonymous_id) DO UPDATE SET
      native_language = EXCLUDED.native_language,
      target_language = EXCLUDED.target_language,
      level = COALESCE(EXCLUDED.level, public.users_profile.level),
      share_anonymous_data = EXCLUDED.share_anonymous_data,
      updated_at = now()
    RETURNING * INTO v_user;
  END IF;

  INSERT INTO public.videos (
    platform, platform_video_id, title, url, detected_language
  )
  VALUES (
    COALESCE(NULLIF(trim(p_platform), ''), 'youtube'),
    trim(p_platform_video_id),
    NULLIF(trim(p_video_title), ''),
    NULLIF(trim(p_video_url), ''),
    NULLIF(trim(p_detected_language), '')
  )
  ON CONFLICT ON CONSTRAINT videos_platform_uid DO UPDATE SET
    title = COALESCE(EXCLUDED.title, public.videos.title),
    url = COALESCE(EXCLUDED.url, public.videos.url),
    detected_language = COALESCE(EXCLUDED.detected_language, public.videos.detected_language),
    updated_at = now()
  RETURNING * INTO v_video;

  v_normalized := lower(trim(both from regexp_replace(p_focus_word, '\s+', ' ', 'g')));

  v_shared := COALESCE(v_user.share_anonymous_data, false);

  INSERT INTO public.bites (
    user_profile_id,
    video_id,
    focus_word,
    normalized_word,
    sentence_context,
    word_translation,
    context_translation,
    timestamp_seconds,
    source_url,
    source_title,
    target_language,
    native_language,
    is_shared_anonymously
  )
  VALUES (
    v_user.id,
    v_video.id,
    trim(p_focus_word),
    v_normalized,
    NULLIF(trim(p_sentence_context), ''),
    NULLIF(trim(p_word_translation), ''),
    NULLIF(trim(p_context_translation), ''),
    p_timestamp_seconds,
    NULLIF(trim(p_source_url), ''),
    NULLIF(trim(p_source_title), ''),
    trim(p_target_language),
    trim(p_native_language),
    v_shared
  )
  RETURNING * INTO v_bite;

  IF v_shared THEN
    UPDATE public.videos
    SET total_bites_count = total_bites_count + 1,
        updated_at = now()
    WHERE id = v_video.id;

    INSERT INTO public.bite_aggregates (
      video_id, normalized_word, target_language, save_count, last_saved_at
    )
    VALUES (
      v_video.id, v_normalized, trim(p_target_language), 1, now()
    )
    ON CONFLICT ON CONSTRAINT bite_aggregates_vid_word_lang DO UPDATE SET
      save_count = public.bite_aggregates.save_count + 1,
      last_saved_at = now();

    INSERT INTO public.video_language_stats (
      video_id, target_language, total_shared_bites, unique_learners, updated_at
    )
    VALUES (
      v_video.id,
      trim(p_target_language),
      1,
      (
        SELECT COUNT(DISTINCT b.user_profile_id)::integer
        FROM public.bites b
        WHERE b.video_id = v_video.id
          AND b.target_language = trim(p_target_language)
          AND b.is_shared_anonymously = true
      ),
      now()
    )
    ON CONFLICT ON CONSTRAINT video_language_stats_vid_lang DO UPDATE SET
      total_shared_bites = public.video_language_stats.total_shared_bites + 1,
      unique_learners = (
        SELECT COUNT(DISTINCT b.user_profile_id)::integer
        FROM public.bites b
        WHERE b.video_id = public.video_language_stats.video_id
          AND b.target_language = public.video_language_stats.target_language
          AND b.is_shared_anonymously = true
      ),
      updated_at = now();
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'bite_id', v_bite.id,
    'video_id', v_video.id,
    'shared', v_shared
  );
END;
$$;
