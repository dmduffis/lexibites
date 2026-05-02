-- Seed profiles.display_name from OAuth / IdP metadata when the user signs up (and backfill empty names).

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

  INSERT INTO public.profiles (id, native_language, target_language, display_name)
  VALUES (NEW.id, 'en', 'en', v_display)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

UPDATE public.profiles p
SET display_name = sub.n,
    updated_at = now()
FROM (
  SELECT
    u.id,
    COALESCE(
      NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
      NULLIF(trim(u.raw_user_meta_data->>'name'), ''),
      NULLIF(trim(u.raw_user_meta_data->>'given_name'), '')
    ) AS n
  FROM auth.users u
) sub
WHERE p.id = sub.id
  AND sub.n IS NOT NULL
  AND (p.display_name IS NULL OR trim(p.display_name) = '');
