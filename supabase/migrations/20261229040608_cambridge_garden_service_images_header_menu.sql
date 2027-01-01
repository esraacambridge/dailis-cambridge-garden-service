/*
# Service image galleries, header services menu, homepage project visibility

1. Purpose
- Lets the administrator upload and manage images for each service (a main featured image plus multiple additional gallery images with editable ALT text and ordering), choose which services appear in the header services menu (with order and icon), and choose which published projects also appear on the homepage.

2. Modified tables
- `services`: new columns `show_in_header` (boolean, default false), `header_order` (integer, default 0), `header_icon` (text, optional lucide icon key shown in the header menu).
- `projects`: new column `show_on_home` (boolean, default false) controlling optional homepage visibility in the "Recent work" section.

3. New tables
- `service_images`: additional gallery images per service.
  - `id` (uuid, primary key)
  - `service_id` (uuid, references services, on delete cascade)
  - `storage_path` (text, path in the public `site-assets` bucket)
  - `alt_text` (text, editable SEO alt text, default '')
  - `sort_order` (integer, admin-controlled ordering)
  - `created_at` (timestamptz)

4. Security
- RLS enabled on `service_images`.
- Public (anon + authenticated) can SELECT images only for active services; admins can read all.
- Only administrators can insert, update, or delete service images (is_admin check).
- Grants follow the existing split: SELECT for anon/authenticated, full CRUD for authenticated admins.
- No changes to service slugs, URLs, or SEO columns.

5. Important notes
- Images are stored in the existing public `site-assets` bucket under `services/<service-id>/...`; its storage policies already restrict writes to administrators.
- Existing rows default to hidden from the header and homepage, so nothing changes visually until the administrator configures them.
*/

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS show_in_header boolean NOT NULL DEFAULT false;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS header_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS header_icon text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS show_on_home boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.service_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  alt_text text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS service_images_service_id_idx ON public.service_images(service_id);

ALTER TABLE public.service_images ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.service_images TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_images TO authenticated;

DROP POLICY IF EXISTS "Public can read images of active services" ON public.service_images;
CREATE POLICY "Public can read images of active services" ON public.service_images
FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.services WHERE services.id = service_images.service_id AND services.is_active = true) OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert service images" ON public.service_images;
CREATE POLICY "Admins can insert service images" ON public.service_images
FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update service images" ON public.service_images;
CREATE POLICY "Admins can update service images" ON public.service_images
FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete service images" ON public.service_images;
CREATE POLICY "Admins can delete service images" ON public.service_images
FOR DELETE TO authenticated USING (public.is_admin());
