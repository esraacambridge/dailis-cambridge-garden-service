/*
# Cambridge Garden core business system

1. Purpose
- Creates the persistent data model for Cambridge Garden's public services, booking requests, private customer photos, projects, gallery images, contact messages, website settings, administrators, and booking status history.
- Seeds the 13 services and the supplied Cambridge Garden contact details so the public site has useful content immediately.

2. New tables and important columns
- `services`: public service catalog, SEO copy, benefits, display order, and active state.
- `bookings`: customer booking requests, requested timing, address, marketing source, status, internal notes, and generated reference.
- `booking_photos`: private storage paths attached to booking requests.
- `booking_status_history`: administrator status audit trail.
- `projects`: completed work records, related service, display mode, cover image, and publish state.
- `project_images`: before, after, or gallery image paths with ordering and pairing metadata.
- `admin_users`: administrator identities linked to Supabase Auth users.
- `website_settings`: editable business details and public logo path.
- `contact_messages`: messages submitted through the public contact form.

3. Security
- Row Level Security is enabled on every new table.
- Public visitors can read only active services, published projects and their public images, and public website settings.
- Booking requests and contact messages are created through validated security-definer functions; customer records and private photos are not publicly readable.
- Authenticated administrators are identified through `admin_users` and can manage the admin-only records.
- Private booking photos use a private storage bucket; public website and project assets use public buckets.
- Storage policies restrict administrator uploads and limit public access to intentionally public assets.

4. Important notes
- The first authenticated account can be registered as the administrator only while no administrator exists, through `bootstrap_admin`.
- Booking submissions start with `New` status and are requests, not confirmed appointments.
- Uploaded booking paths are accepted only from the pending booking-photo folder and are stored as private records.
- No qualifications, reviews, or unverified location claims are seeded.
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_description text NOT NULL,
  description text NOT NULL,
  seo_title text NOT NULL,
  seo_description text NOT NULL,
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  service_id uuid NOT NULL REFERENCES public.services(id),
  preferred_date date NOT NULL,
  preferred_time text,
  property_address text,
  postcode text,
  job_description text,
  marketing_source text NOT NULL,
  marketing_source_other text,
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Pending', 'Confirmed', 'Completed', 'Cancelled')),
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.booking_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.booking_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('New', 'Pending', 'Confirmed', 'Completed', 'Cancelled')),
  note text,
  changed_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  service_id uuid NOT NULL REFERENCES public.services(id),
  description text NOT NULL,
  location text NOT NULL,
  project_date date,
  display_type text NOT NULL DEFAULT 'Gallery Only' CHECK (display_type IN ('Before & After', 'Gallery Only')),
  cover_image_path text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  image_type text NOT NULL DEFAULT 'gallery' CHECK (image_type IN ('before', 'after', 'gallery')),
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  pair_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Daniel',
  role text NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.website_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  business_name text NOT NULL DEFAULT 'Cambridge Garden',
  owner_name text NOT NULL DEFAULT 'Daniel',
  phone text NOT NULL DEFAULT '07823802650',
  email text NOT NULL DEFAULT 'dailiscacs@gmail.com',
  location text NOT NULL DEFAULT 'Cambridge, United Kingdom',
  logo_path text NOT NULL DEFAULT 'Dailis_Cambridge_Garden_Logo.webp',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookings_service_id_idx ON public.bookings(service_id);
CREATE INDEX IF NOT EXISTS bookings_status_idx ON public.bookings(status);
CREATE INDEX IF NOT EXISTS bookings_preferred_date_idx ON public.bookings(preferred_date);
CREATE INDEX IF NOT EXISTS project_images_project_id_idx ON public.project_images(project_id);
CREATE INDEX IF NOT EXISTS projects_service_id_idx ON public.projects(service_id);
CREATE INDEX IF NOT EXISTS projects_published_idx ON public.projects(is_published);
CREATE INDEX IF NOT EXISTS booking_status_history_booking_id_idx ON public.booking_status_history(booking_id);

INSERT INTO public.services (slug, name, short_description, description, seo_title, seo_description, benefits, image_url, display_order)
VALUES
('grass-cutting-cambridge', 'Grass Cutting', 'Neat, reliable lawn mowing for gardens of every size.', 'Keep your lawn looking cared for with dependable grass cutting across Cambridge. Cambridge Garden can help with one-off mowing or a regular maintenance visit, including tidy edges and a clean finish around paths and borders.', 'Grass Cutting Cambridge | Cambridge Garden', 'Reliable grass cutting and lawn mowing in Cambridge for neat gardens, regular maintenance, and one-off visits from Cambridge Garden.', '["A tidy, even finish", "Flexible one-off or regular visits", "Careful work around paths and borders"]'::jsonb, 'https://images.pexels.com/photos/58931/pexels-photo-58931.jpeg?auto=compress&cs=tinysrgb&w=1200', 1),
('garden-clearance-cambridge', 'Garden Clearance', 'Clear overgrown, cluttered, or tired outdoor spaces.', 'Garden clearance can make an outdoor space feel usable again. From accumulated green waste and overgrown areas to general garden clutter, Cambridge Garden offers practical clearance support with a clear plan for getting the space back under control.', 'Garden Clearance Cambridge | Cambridge Garden', 'Practical garden clearance in Cambridge for overgrown spaces, green waste, and outdoor areas that need a fresh start.', '["A clearer, more usable garden", "Practical work for small and large jobs", "Green waste and garden clutter handled"]'::jsonb, 'https://images.pexels.com/photos/450516/pexels-photo-450516.jpeg?auto=compress&cs=tinysrgb&w=1200', 2),
('hedge-trimming-cambridge', 'Hedge & Bush Trimming', 'Bring shape and definition back to hedges and shrubs.', 'Well-kept hedges and bushes help a garden look structured and cared for. Cambridge Garden provides trimming and shaping in Cambridge with attention to the surrounding beds, paths, and boundaries so the finished space feels balanced and tidy.', 'Hedge Trimming Cambridge | Cambridge Garden', 'Professional hedge and bush trimming in Cambridge to shape, tidy, and maintain garden boundaries and shrubs.', '["Sharper garden boundaries", "Tidy shaping and reduction", "Careful attention to surrounding areas"]'::jsonb, 'https://images.pexels.com/photos/1458694/pexels-photo-1458694.jpeg?auto=compress&cs=tinysrgb&w=1200', 3),
('driveway-cleaning-cambridge', 'Driveway Weed Removal', 'Remove weeds and tidy the hardstanding around your home.', 'Weeds around driveways, paths, and hardstanding can quickly make an otherwise tidy property look neglected. Cambridge Garden helps remove unwanted growth and refresh the appearance of outdoor access areas in Cambridge.', 'Driveway Weed Removal Cambridge | Cambridge Garden', 'Driveway weed removal and hardstanding tidy-ups in Cambridge for cleaner, more presentable outdoor areas.', '["Cleaner-looking driveways and paths", "Focused weed removal", "A more cared-for first impression"]'::jsonb, 'https://images.pexels.com/photos/1022936/pexels-photo-1022936.jpeg?auto=compress&cs=tinysrgb&w=1200', 4),
('painting-decorating-cambridge', 'Painting & Decorating', 'Freshen up rooms, features, and property areas with a clean finish.', 'A well-chosen paint refresh can make a room or property feature feel new again. Cambridge Garden offers practical painting and decorating support for suitable indoor and outdoor maintenance jobs, with a focus on preparation, neatness, and a finish that suits the space.', 'Painting & Decorating Cambridge | Cambridge Garden', 'Painting and decorating support in Cambridge for practical property refreshes, tidy finishes, and small maintenance projects.', '["A fresher, brighter finish", "Practical support for small jobs", "Careful preparation and tidy working"]'::jsonb, 'https://images.pexels.com/photos/6474343/pexels-photo-6474343.jpeg?auto=compress&cs=tinysrgb&w=1200', 5),
('weeding-cambridge', 'Weeding', 'Take back control of borders, beds, and paved areas.', 'Regular weeding keeps planting areas looking intentional and gives garden plants more room to thrive. Cambridge Garden can help with seasonal tidy-ups or regular visits around borders, paths, patios, and other outdoor areas.', 'Weeding Services Cambridge | Cambridge Garden', 'Reliable weeding services in Cambridge for garden borders, beds, paths, patios, and regular outdoor maintenance.', '["Tidier borders and beds", "Less unwanted growth", "One-off or recurring support"]'::jsonb, 'https://images.pexels.com/photos/2132227/pexels-photo-2132227.jpeg?auto=compress&cs=tinysrgb&w=1200', 6),
('planting-services-cambridge', 'Planting Services', 'Add new life and structure to your outdoor space.', 'Whether you are filling a tired border or adding a few carefully chosen plants, Cambridge Garden offers hands-on planting support for Cambridge gardens. We can help with preparation, planting, and leaving the area tidy afterwards.', 'Planting Services Cambridge | Cambridge Garden', 'Planting services in Cambridge for refreshed borders, new garden plants, and practical outdoor improvements.', '["A more welcoming garden", "Careful preparation and planting", "Support for small planting projects"]'::jsonb, 'https://images.pexels.com/photos/1458695/pexels-photo-1458695.jpeg?auto=compress&cs=tinysrgb&w=1200', 7),
('jet-washing-cambridge', 'Jet Washing', 'Refresh patios, paths, and suitable outdoor surfaces.', 'Outdoor surfaces can gather dirt and weathering over time. Cambridge Garden provides practical jet washing support in Cambridge for patios, paths, and other suitable areas, helping restore a cleaner and brighter appearance.', 'Jet Washing Cambridge | Cambridge Garden', 'Jet washing and pressure washing support in Cambridge for patios, paths, and suitable outdoor surfaces.', '["Brighter hard surfaces", "Practical outdoor cleaning", "A more presentable garden area"]'::jsonb, 'https://images.pexels.com/photos/48889/pexels-photo-48889.jpeg?auto=compress&cs=tinysrgb&w=1200', 8),
('fence-painting-cambridge', 'Fence & Shed Painting', 'Protect and refresh outdoor timber with a careful paint finish.', 'Fences and sheds can change the feel of a garden. Cambridge Garden offers practical painting support for outdoor timber, helping refresh tired surfaces and give boundaries and storage areas a more finished appearance.', 'Fence Painting Cambridge | Cambridge Garden', 'Fence and shed painting in Cambridge for refreshed garden boundaries, outdoor timber, and tidy property maintenance.', '["A refreshed garden boundary", "Neater sheds and timber features", "Careful preparation and coverage"]'::jsonb, 'https://images.pexels.com/photos/221047/pexels-photo-221047.jpeg?auto=compress&cs=tinysrgb&w=1200', 9),
('fence-repairs-cambridge', 'Fence Repairs', 'Practical repairs to help keep garden boundaries secure and tidy.', 'Loose panels, worn posts, and small areas of damage can affect both the look and usefulness of a fence. Cambridge Garden can help with practical fence repairs and small boundary maintenance jobs across Cambridge.', 'Fence Repairs Cambridge | Cambridge Garden', 'Practical fence repairs in Cambridge for damaged panels, worn posts, and tidy garden boundaries.', '["A tidier boundary", "Practical small repairs", "Help with panels, posts, and fittings"]'::jsonb, 'https://images.pexels.com/photos/1301856/pexels-photo-1301856.jpeg?auto=compress&cs=tinysrgb&w=1200', 10),
('outdoor-cleaning-cambridge', 'Outdoor Area Cleaning', 'Bring patios, paths, and garden areas back to a cleaner standard.', 'A thorough outdoor tidy can change how a property feels. Cambridge Garden helps clean and reset outdoor areas, from paved spaces and paths to garden features that need practical attention before they can be enjoyed again.', 'Outdoor Cleaning Cambridge | Cambridge Garden', 'Outdoor area cleaning in Cambridge for patios, paths, garden features, and practical property maintenance.', '["A cleaner outdoor space", "Better presentation around the property", "Flexible help with awkward areas"]'::jsonb, 'https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg?auto=compress&cs=tinysrgb&w=1200', 11),
('waste-removal-cambridge', 'Waste Removal', 'Clear away garden waste and unwanted outdoor materials.', 'After a garden project or tidy-up, unwanted waste can take up valuable space. Cambridge Garden provides practical garden waste removal in Cambridge so cleared areas can be left more usable and presentable.', 'Garden Waste Removal Cambridge | Cambridge Garden', 'Garden waste removal in Cambridge for green waste, outdoor clear-outs, and practical property maintenance jobs.', '["A clearer outdoor area", "Less garden waste to manage", "Useful support after clearances and tidy-ups"]'::jsonb, 'https://images.pexels.com/photos/1072824/pexels-photo-1072824.jpeg?auto=compress&cs=tinysrgb&w=1200', 12),
('general-maintenance-cambridge', 'General Maintenance & Small Jobs', 'Flexible help for the outdoor jobs that do not fit one box.', 'Some property jobs are small, awkward, or simply waiting for the right person. Cambridge Garden offers flexible general maintenance support in Cambridge for practical garden and property tasks, from small repairs to finishing touches around the home.', 'General Maintenance Cambridge | Cambridge Garden', 'Flexible general maintenance and small property jobs in Cambridge from a friendly local gardening business.', '["Flexible help for varied jobs", "A practical approach", "Small jobs welcome"]'::jsonb, 'https://images.pexels.com/photos/1458696/pexels-photo-1458696.jpeg?auto=compress&cs=tinysrgb&w=1200', 13)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, short_description = EXCLUDED.short_description, description = EXCLUDED.description, seo_title = EXCLUDED.seo_title, seo_description = EXCLUDED.seo_description, benefits = EXCLUDED.benefits, image_url = EXCLUDED.image_url, display_order = EXCLUDED.display_order, updated_at = now();

INSERT INTO public.website_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.bootstrap_admin(p_display_name text DEFAULT 'Daniel')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR EXISTS (SELECT 1 FROM public.admin_users) THEN
    RETURN false;
  END IF;
  INSERT INTO public.admin_users (id, display_name) VALUES (auth.uid(), COALESCE(NULLIF(trim(p_display_name), ''), 'Daniel'));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_booking(
  p_full_name text,
  p_email text,
  p_phone text,
  p_service_slug text,
  p_preferred_date date,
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
  IF length(trim(COALESCE(p_full_name, ''))) < 2 OR length(trim(COALESCE(p_email, ''))) < 5 OR length(trim(COALESCE(p_phone, ''))) < 5 OR p_preferred_date IS NULL THEN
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
  IF COALESCE(array_length(p_photo_paths, 1), 0) > 10 THEN
    RAISE EXCEPTION 'Too many photos';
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

CREATE OR REPLACE FUNCTION public.create_contact_message(p_full_name text, p_email text, p_phone text DEFAULT NULL, p_message text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF length(trim(COALESCE(p_full_name, ''))) < 2 OR p_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(trim(COALESCE(p_message, ''))) < 5 THEN
    RAISE EXCEPTION 'Please complete the contact form';
  END IF;
  INSERT INTO public.contact_messages (full_name, email, phone, message)
  VALUES (trim(p_full_name), lower(trim(p_email)), NULLIF(trim(COALESCE(p_phone, '')), ''), trim(p_message))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_booking_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.booking_status_history (booking_id, status, note, changed_by)
    VALUES (NEW.id, NEW.status, NEW.internal_notes, auth.uid());
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_status_history_trigger ON public.bookings;
CREATE TRIGGER bookings_status_history_trigger BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.record_booking_status_change();

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.services TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT SELECT ON public.booking_photos TO authenticated;
GRANT SELECT ON public.booking_status_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT ON public.project_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.project_images TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT SELECT ON public.website_settings TO anon, authenticated;
GRANT UPDATE ON public.website_settings TO authenticated;
GRANT SELECT ON public.contact_messages TO authenticated;
GRANT UPDATE ON public.contact_messages TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_booking(text, text, text, text, date, text, text, text, text, text, text, text[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_contact_message(text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_booking_status_change() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.bootstrap_admin(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.record_booking_status_change() FROM anon;

DROP POLICY IF EXISTS "Public can read active services" ON public.services;
CREATE POLICY "Public can read active services" ON public.services FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert services" ON public.services;
CREATE POLICY "Admins can insert services" ON public.services FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update services" ON public.services;
CREATE POLICY "Admins can update services" ON public.services FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete services" ON public.services;
CREATE POLICY "Admins can delete services" ON public.services FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read bookings" ON public.bookings;
CREATE POLICY "Admins can read bookings" ON public.bookings FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert bookings" ON public.bookings;
CREATE POLICY "Admins can insert bookings" ON public.bookings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update bookings" ON public.bookings;
CREATE POLICY "Admins can update bookings" ON public.bookings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete bookings" ON public.bookings;
CREATE POLICY "Admins can delete bookings" ON public.bookings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read booking photos" ON public.booking_photos;
CREATE POLICY "Admins can read booking photos" ON public.booking_photos FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert booking photos" ON public.booking_photos;
CREATE POLICY "Admins can insert booking photos" ON public.booking_photos FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update booking photos" ON public.booking_photos;
CREATE POLICY "Admins can update booking photos" ON public.booking_photos FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete booking photos" ON public.booking_photos;
CREATE POLICY "Admins can delete booking photos" ON public.booking_photos FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read booking history" ON public.booking_status_history;
CREATE POLICY "Admins can read booking history" ON public.booking_status_history FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert booking history" ON public.booking_status_history;
CREATE POLICY "Admins can insert booking history" ON public.booking_status_history FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update booking history" ON public.booking_status_history;
CREATE POLICY "Admins can update booking history" ON public.booking_status_history FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete booking history" ON public.booking_status_history;
CREATE POLICY "Admins can delete booking history" ON public.booking_status_history FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read published projects" ON public.projects;
CREATE POLICY "Public can read published projects" ON public.projects FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert projects" ON public.projects;
CREATE POLICY "Admins can insert projects" ON public.projects FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update projects" ON public.projects;
CREATE POLICY "Admins can update projects" ON public.projects FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete projects" ON public.projects;
CREATE POLICY "Admins can delete projects" ON public.projects FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read images from published projects" ON public.project_images;
CREATE POLICY "Public can read images from published projects" ON public.project_images FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.projects WHERE projects.id = project_images.project_id AND projects.is_published = true) OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert project images" ON public.project_images;
CREATE POLICY "Admins can insert project images" ON public.project_images FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update project images" ON public.project_images;
CREATE POLICY "Admins can update project images" ON public.project_images FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete project images" ON public.project_images;
CREATE POLICY "Admins can delete project images" ON public.project_images FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read own admin profile" ON public.admin_users;
CREATE POLICY "Admins can read own admin profile" ON public.admin_users FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert admin profiles" ON public.admin_users;
CREATE POLICY "Admins can insert admin profiles" ON public.admin_users FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update admin profiles" ON public.admin_users;
CREATE POLICY "Admins can update admin profiles" ON public.admin_users FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete admin profiles" ON public.admin_users;
CREATE POLICY "Admins can delete admin profiles" ON public.admin_users FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read website settings" ON public.website_settings;
CREATE POLICY "Public can read website settings" ON public.website_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins can insert website settings" ON public.website_settings;
CREATE POLICY "Admins can insert website settings" ON public.website_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update website settings" ON public.website_settings;
CREATE POLICY "Admins can update website settings" ON public.website_settings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete website settings" ON public.website_settings;
CREATE POLICY "Admins can delete website settings" ON public.website_settings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read contact messages" ON public.contact_messages;
CREATE POLICY "Admins can read contact messages" ON public.contact_messages FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert contact messages" ON public.contact_messages;
CREATE POLICY "Admins can insert contact messages" ON public.contact_messages FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update contact messages" ON public.contact_messages;
CREATE POLICY "Admins can update contact messages" ON public.contact_messages FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete contact messages" ON public.contact_messages;
CREATE POLICY "Admins can delete contact messages" ON public.contact_messages FOR DELETE TO authenticated USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
('site-assets', 'site-assets', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
('project-images', 'project-images', true, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp']),
('booking-photos', 'booking-photos', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can read site assets" ON storage.objects;
CREATE POLICY "Public can read site assets" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-assets');
DROP POLICY IF EXISTS "Admins can insert site assets" ON storage.objects;
CREATE POLICY "Admins can insert site assets" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can update site assets" ON storage.objects;
CREATE POLICY "Admins can update site assets" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'site-assets' AND public.is_admin()) WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can delete site assets" ON storage.objects;
CREATE POLICY "Admins can delete site assets" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'site-assets' AND public.is_admin());

DROP POLICY IF EXISTS "Public can read project images" ON storage.objects;
CREATE POLICY "Public can read project images" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'project-images');
DROP POLICY IF EXISTS "Admins can insert project images" ON storage.objects;
CREATE POLICY "Admins can insert project images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'project-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can update project images" ON storage.objects;
CREATE POLICY "Admins can update project images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'project-images' AND public.is_admin()) WITH CHECK (bucket_id = 'project-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can delete project images" ON storage.objects;
CREATE POLICY "Admins can delete project images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'project-images' AND public.is_admin());

DROP POLICY IF EXISTS "Visitors can upload pending booking photos" ON storage.objects;
CREATE POLICY "Visitors can upload pending booking photos" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'booking-photos' AND (storage.foldername(name))[1] = 'pending');
DROP POLICY IF EXISTS "Admins can read booking photos" ON storage.objects;
CREATE POLICY "Admins can read booking photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'booking-photos' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can delete booking photos" ON storage.objects;
CREATE POLICY "Admins can delete booking photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'booking-photos' AND public.is_admin());
