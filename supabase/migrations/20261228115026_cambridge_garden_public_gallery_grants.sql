/*
# Restore public gallery read access

1. Purpose
- Restores the minimum anonymous read privilege needed for the public homepage and Our Work gallery to load published project records and their image records.

2. Access changes
- Grants `SELECT` on `projects` and `project_images` to the anonymous website role.
- Existing Row Level Security policies continue to limit results to published projects and images belonging to published projects.

3. Security
- No write privileges are granted to anonymous visitors.
- Private bookings, booking photos, admin records, and contact messages remain protected.
*/

GRANT SELECT ON public.projects, public.project_images TO anon;
