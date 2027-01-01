/*
# Cambridge Garden security hardening

1. Purpose
- Removes inherited broad Data API grants from Cambridge Garden tables and storage objects.
- Separates public read policies from administrator read policies so anonymous visitors do not need administrator checks.

2. Access changes
- Anonymous visitors can read only the public service catalog, published projects, public project images, and website settings.
- Anonymous visitors can call only the validated public booking and contact submission functions and can upload only pending booking photos.
- Authenticated administrators retain the required management access through the existing `is_admin()` policies.
- Private booking records, booking photos, contact messages, and status history are not readable by anonymous visitors.

3. Function security
- Administrator bootstrap, administrator checks, and the status-history trigger function are no longer executable by anonymous callers.
- Public booking and contact functions remain callable because they are the server-side entry points for the public forms and validate their inputs before writing.

4. Important notes
- This migration changes grants and policies only; it does not delete business records or storage files.
- Public project and site assets remain intentionally public so published website pages can display them.
*/

REVOKE ALL ON public.services, public.bookings, public.booking_photos, public.booking_status_history, public.projects, public.project_images, public.admin_users, public.website_settings, public.contact_messages FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.services TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_status_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_images TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;
GRANT SELECT ON public.website_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.website_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_messages TO authenticated;

DROP POLICY IF EXISTS "Public can read active services" ON public.services;
DROP POLICY IF EXISTS "Admins can read all services" ON public.services;
CREATE POLICY "Public can read active services" ON public.services FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "Admins can read all services" ON public.services FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read published projects" ON public.projects;
DROP POLICY IF EXISTS "Admins can read all projects" ON public.projects;
CREATE POLICY "Public can read published projects" ON public.projects FOR SELECT TO anon, authenticated USING (is_published = true);
CREATE POLICY "Admins can read all projects" ON public.projects FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read images from published projects" ON public.project_images;
DROP POLICY IF EXISTS "Admins can read all project images" ON public.project_images;
CREATE POLICY "Public can read images from published projects" ON public.project_images FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.projects WHERE projects.id = project_images.project_id AND projects.is_published = true));
CREATE POLICY "Admins can read all project images" ON public.project_images FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read website settings" ON public.website_settings;
DROP POLICY IF EXISTS "Admins can read website settings" ON public.website_settings;
CREATE POLICY "Public can read website settings" ON public.website_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can read website settings" ON public.website_settings FOR SELECT TO authenticated USING (public.is_admin());

REVOKE EXECUTE ON FUNCTION public.bootstrap_admin(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.record_booking_status_change() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_booking_status_change() TO authenticated;

REVOKE ALL ON storage.objects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON storage.objects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
