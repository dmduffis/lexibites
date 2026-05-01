-- RLS + SECURITY DEFINER RPCs (no direct anon writes to private tables)

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE public.users_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bite_aggregates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_language_stats ENABLE ROW LEVEL SECURITY;

-- Private: no direct access for anon/authenticated (extension uses anon key + RPC only)
CREATE POLICY "Deny direct access users_profile"
  ON public.users_profile FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny direct access bites"
  ON public.bites FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Public metadata + aggregates (read-only for insights / recommendations UI)
CREATE POLICY "Public read videos metadata"
  ON public.videos FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read bite aggregates"
  ON public.bite_aggregates FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read video language stats"
  ON public.video_language_stats FOR SELECT TO anon, authenticated USING (true);

-- No direct inserts/updates on videos from clients (RPC owns writes)
CREATE POLICY "Deny client writes videos"
  ON public.videos FOR INSERT TO anon, authenticated WITH CHECK (false);

CREATE POLICY "Deny client updates videos"
  ON public.videos FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny client deletes videos"
  ON public.videos FOR DELETE TO anon, authenticated USING (false);

CREATE POLICY "Deny client writes bite_aggregates"
  ON public.bite_aggregates FOR INSERT TO anon, authenticated WITH CHECK (false);

CREATE POLICY "Deny client updates bite_aggregates"
  ON public.bite_aggregates FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny client deletes bite_aggregates"
  ON public.bite_aggregates FOR DELETE TO anon, authenticated USING (false);

CREATE POLICY "Deny client writes video_language_stats"
  ON public.video_language_stats FOR INSERT TO anon, authenticated WITH CHECK (false);

CREATE POLICY "Deny client updates video_language_stats"
  ON public.video_language_stats FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny client deletes video_language_stats"
  ON public.video_language_stats FOR DELETE TO anon, authenticated USING (false);

-- ---------------------------------------------------------------------------
-- RPC: create or update anonymous profile (no PII)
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
    'share_anonymous_data', r.share_anonymous_data,
    'native_language', r.native_language,
    'target_language', r.target_language,
    'level', r.level
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- RPC: save bite (personal row always when called; aggregates only if opted in)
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
  IF p_anonymous_id IS NULL OR length(trim(p_anonymous_id)) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_anonymous_id');
  END IF;
  IF p_platform_video_id IS NULL OR length(trim(p_platform_video_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_platform_video_id');
  END IF;
  IF p_focus_word IS NULL OR length(trim(p_focus_word)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_focus_word');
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

-- ---------------------------------------------------------------------------
-- RPC: public insights (aggregates only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_video_insights(
  p_platform_video_id text,
  p_target_language text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  v public.videos;
  total_shared integer := 0;
  words jsonb := '[]'::jsonb;
BEGIN
  IF p_platform_video_id IS NULL OR length(trim(p_platform_video_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_platform_video_id');
  END IF;

  SELECT * INTO v
  FROM public.videos
  WHERE platform = 'youtube' AND platform_video_id = trim(p_platform_video_id);

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'totalSharedBites', 0,
      'popularWords', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(s.total_shared_bites, 0)
  INTO total_shared
  FROM public.video_language_stats s
  WHERE s.video_id = v.id AND s.target_language = trim(p_target_language);

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('word', a.normalized_word, 'count', a.save_count)
      ORDER BY a.save_count DESC, a.normalized_word ASC
    ),
    '[]'::jsonb
  )
  INTO words
  FROM (
    SELECT ba.normalized_word, ba.save_count
    FROM public.bite_aggregates ba
    WHERE ba.video_id = v.id AND ba.target_language = trim(p_target_language)
    ORDER BY ba.save_count DESC, ba.normalized_word ASC
    LIMIT 30
  ) a;

  RETURN jsonb_build_object(
    'ok', true,
    'totalSharedBites', COALESCE(total_shared, 0),
    'popularWords', words
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- RPC: recommendations (aggregate + public video fields only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_recommendations(
  p_target_language text,
  p_level text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  rows jsonb;
BEGIN
  IF p_target_language IS NULL OR length(trim(p_target_language)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_target_language');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'title', x.title,
        'url', x.url,
        'platformVideoId', x.platform_video_id,
        'totalSharedBites', x.total_shared_bites,
        'topWords', x.top_words
      )
      ORDER BY x.total_shared_bites DESC, x.updated_at DESC
    ),
    '[]'::jsonb
  )
  INTO rows
  FROM (
    SELECT
      v.title,
      v.url,
      v.platform_video_id,
      s.total_shared_bites,
      s.updated_at,
      (
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object('word', ba.normalized_word, 'count', ba.save_count)
            ORDER BY ba.save_count DESC, ba.normalized_word ASC
          ),
          '[]'::jsonb
        )
        FROM (
          SELECT ba2.normalized_word, ba2.save_count
          FROM public.bite_aggregates ba2
          WHERE ba2.video_id = v.id AND ba2.target_language = trim(p_target_language)
          ORDER BY ba2.save_count DESC, ba2.normalized_word ASC
          LIMIT 3
        ) ba
      ) AS top_words
    FROM public.video_language_stats s
    JOIN public.videos v ON v.id = s.video_id
    WHERE s.target_language = trim(p_target_language)
      AND s.total_shared_bites > 0
    ORDER BY s.total_shared_bites DESC, s.updated_at DESC
    LIMIT 25
  ) x;

  RETURN jsonb_build_object('ok', true, 'videos', COALESCE(rows, '[]'::jsonb));
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants: RPC only for writes; SELECT policies cover aggregate reads
-- ---------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.create_or_get_anonymous_user(text, text, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_bite(
  text, text, text, text, boolean, text, text, text, text, text, text, text, text, text, numeric, text, text
) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_video_insights(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_recommendations(text, text) TO anon, authenticated;
