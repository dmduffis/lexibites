-- Languages the learner is studying (multi-select in dashboard profile).
-- target_language stays the "primary" code for lexi-chat / extension; app keeps it in sync with learning_languages[1].

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS learning_languages text[];

UPDATE public.profiles
SET learning_languages = ARRAY[lower(trim(target_language))]
WHERE (learning_languages IS NULL OR cardinality(learning_languages) = 0)
  AND target_language IS NOT NULL
  AND length(trim(target_language)) > 0;

UPDATE public.profiles
SET learning_languages = ARRAY['en']
WHERE learning_languages IS NULL OR cardinality(learning_languages) = 0;

ALTER TABLE public.profiles
  ALTER COLUMN learning_languages SET DEFAULT ARRAY['en']::text[];

ALTER TABLE public.profiles
  ALTER COLUMN learning_languages SET NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_lexi_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display text;
BEGIN
  v_display := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'given_name'), '')
  );

  INSERT INTO public.profiles (id, native_language, target_language, display_name, learning_languages)
  VALUES (NEW.id, 'en', 'en', v_display, ARRAY['en'])
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
