/*
# Local SEO: service areas table, business name, and service SEO refresh

1. New Tables
- `service_areas`: editable list of Cambridge areas the business serves.
  - `id` (uuid, primary key)
  - `name` (text, not null) — e.g. "Cherry Hinton"
  - `display_order` (integer, not null, default 0) — ordering on the homepage
  - `is_published` (boolean, not null, default true) — only published rows show publicly
  - `created_at` (timestamptz, default now())

2. Modified Tables (data only, no schema changes)
- `website_settings`: business_name updated to the exact trading name "Dailis Cambridge Garden Services".
- `services`: seo_title / seo_description refreshed for local keyword targeting
  (Gardening Services Cambridge, Lawn Mowing Cambridge, Hedge Cutting Cambridge,
  Pressure Washing Cambridge, Driveway Cleaning Cambridge, Handyman Services Cambridge, etc.)
  with unique titles/descriptions per service and the exact business name.

3. Security
- Enable RLS on `service_areas`.
- Public (anon + authenticated) may SELECT only published rows.
- Authenticated administrators may SELECT/INSERT/UPDATE/DELETE via `is_admin()`.
- Grants: SELECT to anon + authenticated; full CRUD to authenticated; service_role full access.

4. Notes
- Seeded with the 11 areas the business actually serves, ordered Cambridge first.
- Idempotent: seed uses a check on name, updates reference rows by stable slug.
*/

CREATE TABLE IF NOT EXISTS public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read published service areas" ON public.service_areas;
CREATE POLICY "Public can read published service areas"
ON public.service_areas FOR SELECT
TO anon, authenticated
USING (is_published = true);

DROP POLICY IF EXISTS "Admins can read service areas" ON public.service_areas;
CREATE POLICY "Admins can read service areas"
ON public.service_areas FOR SELECT
TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert service areas" ON public.service_areas;
CREATE POLICY "Admins can insert service areas"
ON public.service_areas FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update service areas" ON public.service_areas;
CREATE POLICY "Admins can update service areas"
ON public.service_areas FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete service areas" ON public.service_areas;
CREATE POLICY "Admins can delete service areas"
ON public.service_areas FOR DELETE
TO authenticated
USING (public.is_admin());

GRANT SELECT ON public.service_areas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.service_areas TO authenticated;
GRANT ALL ON public.service_areas TO service_role;

UPDATE public.website_settings SET business_name = 'Dailis Cambridge Garden Services';

UPDATE public.services SET
  seo_title = 'Grass Cutting Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Regular grass cutting and lawn mowing in Cambridge from Dailis Cambridge Garden Services. Neat lawns, tidy edges and a reliable local service. Get a free quote.'
WHERE slug = 'grass-cutting-cambridge';

UPDATE public.services SET
  seo_title = 'Garden Clearance Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Garden clearance in Cambridge for overgrown or cluttered outdoor spaces. Dailis Cambridge Garden Services clears green waste and gets gardens back under control.'
WHERE slug = 'garden-clearance-cambridge';

UPDATE public.services SET
  seo_title = 'Hedge Cutting Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Hedge cutting and bush trimming in Cambridge from Dailis Cambridge Garden Services. Shapely, well-kept hedges with a tidy finish. Free quotes available.'
WHERE slug = 'hedge-trimming-cambridge';

UPDATE public.services SET
  seo_title = 'Driveway Cleaning Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Driveway cleaning and weed removal in Cambridge from Dailis Cambridge Garden Services. Cleaner, more presentable hardstanding around your home. Get a free quote.'
WHERE slug = 'driveway-cleaning-cambridge';

UPDATE public.services SET
  seo_title = 'Painting & Decorating Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Painting and decorating in Cambridge from Dailis Cambridge Garden Services. Practical property refreshes inside and out with a clean, careful finish.'
WHERE slug = 'painting-decorating-cambridge';

UPDATE public.services SET
  seo_title = 'Weeding Services Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Weeding services in Cambridge from Dailis Cambridge Garden Services. Borders, beds, paths and patios kept clear and well maintained. Request a free quote.'
WHERE slug = 'weeding-cambridge';

UPDATE public.services SET
  seo_title = 'Planting Services Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Planting services in Cambridge from Dailis Cambridge Garden Services. Refreshed borders, new plants and seasonal colour for your garden. Free quotes available.'
WHERE slug = 'planting-services-cambridge';

UPDATE public.services SET
  seo_title = 'Pressure Washing Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Pressure washing and jet washing in Cambridge from Dailis Cambridge Garden Services. Patios, paths and suitable outdoor surfaces refreshed. Get a free quote.'
WHERE slug = 'jet-washing-cambridge';

UPDATE public.services SET
  seo_title = 'Fence Painting Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Fence and shed painting in Cambridge from Dailis Cambridge Garden Services. Protected, refreshed outdoor timber with a careful paint finish. Request a free quote.'
WHERE slug = 'fence-painting-cambridge';

UPDATE public.services SET
  seo_title = 'Fence Repairs Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Fence repairs in Cambridge from Dailis Cambridge Garden Services. Damaged panels and worn posts made secure, tidy and weather-ready. Free quotes available.'
WHERE slug = 'fence-repairs-cambridge';

UPDATE public.services SET
  seo_title = 'Outdoor Cleaning Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Outdoor area cleaning in Cambridge from Dailis Cambridge Garden Services. Patios, paths and garden features brought back to a clean standard. Get a free quote.'
WHERE slug = 'outdoor-cleaning-cambridge';

UPDATE public.services SET
  seo_title = 'Garden Waste Removal Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Garden waste removal in Cambridge from Dailis Cambridge Garden Services. Green waste and outdoor clear-outs taken away and disposed of responsibly. Free quotes.'
WHERE slug = 'waste-removal-cambridge';

UPDATE public.services SET
  seo_title = 'Handyman Services Cambridge | Dailis Cambridge Garden Services',
  seo_description = 'Flexible handyman services in Cambridge from Dailis Cambridge Garden Services. Small outdoor jobs, general maintenance and repairs handled by one local contact.'
WHERE slug = 'general-maintenance-cambridge';

INSERT INTO public.service_areas (name, display_order, is_published)
SELECT area, ord, true
FROM (VALUES
  ('Cambridge', 0),
  ('Chesterton', 1),
  ('Cherry Hinton', 2),
  ('Trumpington', 3),
  ('Histon', 4),
  ('Girton', 5),
  ('Milton', 6),
  ('Fulbourn', 7),
  ('Great Shelford', 8),
  ('Teversham', 9),
  ('Impington', 10)
) AS areas(area, ord)
WHERE NOT EXISTS (SELECT 1 FROM public.service_areas WHERE name = area);
