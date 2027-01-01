CREATE OR REPLACE FUNCTION public.create_booking(
  p_full_name text,
  p_email text,
  p_phone text,
  p_service_slug text,
  p_preferred_date date DEFAULT NULL,
  p_preferred_time text DEFAULT NULL,
  p_property_address text DEFAULT NULL,
  p_postcode text DEFAULT NULL,
  p_job_description text DEFAULT NULL,
  p_marketing_source text DEFAULT 'Other',
  p_marketing_source_other text DEFAULT NULL,
  p_photo_paths text[] DEFAULT ARRAY[]::text[]
)
RETURNS TABLE (booking_id uuid, booking_reference text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service_id uuid;
  v_booking_id uuid;
  v_reference text;
  v_path text;
BEGIN
  IF length(trim(COALESCE(p_full_name, ''))) < 2 OR length(trim(COALESCE(p_email, ''))) < 5 OR length(trim(COALESCE(p_phone, ''))) < 5 THEN
    RAISE EXCEPTION 'Required booking details are missing';
  END IF;
  IF p_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Invalid email address';
  END IF;
  IF p_marketing_source NOT IN ('Google Search', 'Google Maps', 'Facebook', 'Instagram', 'TikTok', 'Recommendation from a Friend', 'Returning Customer', 'Leaflet / Flyer', 'Other') THEN
    RAISE EXCEPTION 'Invalid marketing source';
  END IF;
  IF p_marketing_source = 'Other' AND length(trim(COALESCE(p_marketing_source_other, ''))) = 0 THEN
    RAISE EXCEPTION 'Please describe the other marketing source';
  END IF;

  SELECT id INTO v_service_id FROM public.services WHERE slug = p_service_slug AND is_active = true;
  IF v_service_id IS NULL THEN
    RAISE EXCEPTION 'Selected service is unavailable';
  END IF;

  v_reference := 'CG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  INSERT INTO public.bookings (reference, full_name, email, phone, service_id, preferred_date, preferred_time, property_address, postcode, job_description, marketing_source, marketing_source_other)
  VALUES (v_reference, trim(p_full_name), lower(trim(p_email)), trim(p_phone), v_service_id, p_preferred_date, NULLIF(trim(COALESCE(p_preferred_time, '')), ''), NULLIF(trim(COALESCE(p_property_address, '')), ''), NULLIF(upper(trim(COALESCE(p_postcode, ''))), ''), NULLIF(trim(COALESCE(p_job_description, '')), ''), p_marketing_source, NULLIF(trim(COALESCE(p_marketing_source_other, '')), ''))
  RETURNING id INTO v_booking_id;

  INSERT INTO public.booking_status_history (booking_id, status) VALUES (v_booking_id, 'New');

  FOREACH v_path IN ARRAY COALESCE(p_photo_paths, ARRAY[]::text[]) LOOP
    IF v_path !~ '^pending/[a-zA-Z0-9_-]+/[a-zA-Z0-9._-]+$' THEN
      RAISE EXCEPTION 'Invalid photo upload';
    END IF;
    INSERT INTO public.booking_photos (booking_id, storage_path) VALUES (v_booking_id, v_path);
  END LOOP;

  RETURN QUERY SELECT v_booking_id, v_reference;
END;
$$;
