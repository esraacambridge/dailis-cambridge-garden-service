# Project memory

## Product intent & audience

- Website for **Dailis Cambridge Garden Services**, a local gardening business in Cambridge, UK; owner **Dailis**; full business name used in settings, page titles, structured data, contact labels, and footer.
- Public site: homepage (hero, 13-service list, "Areas we cover", recent-work section, booking), 13 service pages, "Our work" gallery with project detail pages, booking form, contact messages.
- Admin dashboard for Dailis: booking requests ("Date to be agreed" when no date), contact messages, per-service images, projects, header services menu, Service areas tab (add/reorder/hide). **Admin registration is removed from the login page** — sign-in only; existing accounts and auth untouched.
- Strong local-SEO focus: owner-specified titles/meta, per-service keyword-targeted SEO in DB, homepage interlinks, sitemap, robots, canonicals, LocalBusiness + Breadcrumb structured data.
- Project pages have share feature (copy link, native share, Facebook/WhatsApp/email). Homepage lists all 11 service areas.

## Brand personality & voice

- Friendly, local, trustworthy tradesperson tone; personal (owner-led), not corporate. UK-English conventions.

## Visual design & UX direction

- Clean white cards with green top accent; garden palette; single H1 per page.
- Header logo increased ~35% (desktop/tablet/mobile), proportions preserved, sharp; nav/business name positions and spacing adjusted to avoid overlap.
- Hero: full-width garden photo background (`cover`, `center`), dark-green gradient overlay stronger on the left for white-text readability, garden vibrant on the right; headline/description/buttons/layout unchanged. Optimised loading (WebP) without visible quality loss.
- Floating mobile "Call Dailis" / "Book online" buttons kept functional; footer has mobile bottom padding incl. safe-area so developer credit + Facebook icon (links to Edeisa's Facebook page, new tab) are fully visible.
- "Our work": before/after sliders; regular projects with one or more images. Booking: no date field, preferred time + sidebar explaining Dailis confirms. No warning banners. Admin-editable ALT text; lazy-loaded images.
- Footer: exact "© 2027 Dailis Cambridge Garden Services. All Rights Reserved." plus Edeisa credit.
- Stack: Vite + React (JSX), Tailwind, lucide-react, `@/` alias (per `.bolt/prompt`).

## Decisions, constraints & rationale

- Validated server-side functions for bookings/messages; gallery public only for published projects; admin restricted to owner's signed-in account. Credentials/tokens in secure storage only, never in code or memory.
- Images persist in storage with auto-compression; admin changes DB-backed and live immediately. Service URL/SEO unaffected by image edits.
- Homepage "recent work" shows only projects flagged `showOnHome`.
- Google Search Console: HTML-tag verification placeholder (comment-marked) in `index.html` — keep intact when editing head.
- Homepage exact title: `Gardening Services Cambridge | Dailis Cambridge Garden Services`; owner-specified meta fixed. SPA caveat: service-page titles render client-side — accepted.
- No email service connected; bookings land in dashboard with reference number.
- Scope discipline: this turn was strictly four targeted changes (login de-registration, mobile footer overlap, logo size, hero background) — no redesign; all URLs, SEO, booking, admin preserved. Carry forward as the default change approach.
- Past build-error patterns: missing icon imports, invalid `&` in JSX `<option>`, stray closing tags, missing model fields, loader destructuring mismatches — keep types aligned with DB models.

## Open questions & assumptions

- Customer confirmation emails (needs an email service)? Unresolved.
- SEO title/meta strings owner-specified — fixed unless changed.
- 13 services and 11 areas assumed complete; header dropdown owner-configured.
- Share channels assumed sufficient.
- GSC verification token pending — owner must paste into the marked placeholder.
- Hero image is the newly supplied garden photo (from Pexels source previously); no other images/content changed.