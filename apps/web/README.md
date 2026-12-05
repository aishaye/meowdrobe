# VIVIE WARDROBE — landing page

Next.js landing page and Supabase-backed waitlist for the VIVIE WARDROBE private beta.

## Commands

- `npm run dev -- --port 3100` — dev server (http://localhost:3100); from the repo root: `npm run web:dev`
- `npm test` — unit and component tests (Vitest)
- `npm run test:e2e` — end-to-end tests (Playwright, desktop and 390px mobile)
- `npm run brand` — regenerate `public/brand/` from `brand-src/`
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm start`

Copy `.env.example` to `.env.local` for local development. `WAITLIST_FAKE=1`
uses an in-memory waitlist and is rejected in production (API routes answer 500).

## Environment

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public site URL (metadata, canonical links) |
| `IP_HASH_SALT` | Secret salt for hashing client IPs; generate with `openssl rand -hex 32` |
| `SUPABASE_URL` | Supabase project URL (required unless `WAITLIST_FAKE=1`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key, server-side only |
| `WAITLIST_BATCH_SIZE` | Number of places in the current batch (default 5000) |
| `WAITLIST_SHOW_COUNT_FROM` | Show the live signup count only from this many signups (default 50) |
| `WAITLIST_RATE_LIMIT_MAX` | Max signups per IP hash per hour (default 5) |
| `WAITLIST_FAKE` | Dev/test only: in-memory waitlist. Never set in production |
| `RESEND_API_KEY` | Optional: enables the welcome email |
| `RESEND_FROM` | Optional: sender address for the welcome email |

## Deploy

1. Create a Supabase project and run `supabase/migrations/0001_waitlist.sql`
   once in the SQL editor. The migration was validated on a local PostgreSQL 17
   but not yet on a live Supabase project, so check it right away by running
   this twice:

   ```sql
   select * from waitlist_join('test@example.test','minimal','later','archive','minimal',now(),null,'manual',null,5000);
   ```

   The first call returns `created = true`, the second `created = false` with
   the same `position`.
2. Import the repository into Vercel and set the variables from `.env.example`
   (without `WAITLIST_FAKE`). Generate `IP_HASH_SALT` with `openssl rand -hex 32`.
   `NEXT_PUBLIC_SITE_URL` and `WAITLIST_SHOW_COUNT_FROM` are baked into the
   pages at build time: after changing either one, redeploy.
   Root Directory of the Vercel project: `apps/web` (already configured).
3. Make the first deploy and check the API on the preview domain:

   ```sh
   curl -i -X POST https://<preview-domain>/api/waitlist \
     -H 'content-type: application/json' \
     -d '{"email":"test@example.test","consent":true,"answers":{"energy":"minimal","lie":"later","priority":"archive"}}'
   ```

   Expected: `200` with `{"ok":true,"status":"created","position":1,"batch":1,"archetype":"minimal","emailSent":false}`
   (`position` depends on earlier rows, `emailSent` is `true` once Resend is
   configured; a repeat call answers `"status":"existing"`).
4. Remove the test rows afterwards:

   ```sql
   delete from public.waitlist where email like '%@example.test';
   -- only if the table is now empty:
   alter sequence public.waitlist_position_seq restart with 1;
   ```

5. Vercel Preview deployments use the same environment variables and therefore
   write to the same database. Use a separate Supabase project for the Preview
   environment, or clean the table before launch.
6. Attach the vivie.club domain, update `NEXT_PUBLIC_SITE_URL` and redeploy.
7. Optional: set up the domain in Resend, then set `RESEND_API_KEY` and `RESEND_FROM`.

## Design

The visual layer follows the approved V15 prototype one to one
(`../../docs/handoff-v15-structure.html`, see `../../docs/superpowers/specs/2026-10-27-v15-design-port.md`).
All landing styles live in `app/globals.css` under the prototype's class names, so
markup can be compared with the prototype directly. Fonts (Instrument Serif, Space
Grotesk, IBM Plex Mono) are self-hosted through `next/font/google`. The root
`index.html` is the prototype with embedded photos; it is git-ignored because the
photos have no confirmed rights.

## Before launch

1. Review or replace the Privacy and Terms texts in `content/legal.ts`, then
   remove the Draft badge in `components/sections/LegalPage.tsx`.
2. When real clothing photos are licensed, put them in `public/photos/` and set
   `image` on the relevant `Visual` entries in `content/*.ts`. The paper
   placeholders (dashed frame + grayscale brand sticker) disappear automatically.
3. Tune `WAITLIST_BATCH_SIZE` and `WAITLIST_SHOW_COUNT_FROM` for the launch batch.
4. Optional: configure the Resend domain for welcome emails.

## Known limitations

- The rate limit is count-then-insert, not atomic: a burst of parallel signups
  from one IP with distinct emails can exceed `WAITLIST_RATE_LIMIT_MAX` per hour.
- The rate limit is checked before the email lookup: someone who is already on
  the list and retries from an IP that is over the limit gets `429`, not
  `"status":"existing"`.
- Queue positions may have gaps after lost insert races.
- `x-forwarded-for` is trusted. This is correct on Vercel but not behind an
  arbitrary proxy.

## Brand assets

Source images live in `brand-src/`. `npm run brand` converts them into
`public/brand/` (logos, WebP banners, cut-out stickers). It also writes a
contact sheet with all stickers to the root `docs/brand/stickers-contact-sheet.png`
(reference only, not deployed).

## Docs

- Spec: [docs/superpowers/specs/2026-10-20-meowdrobe-landing-design.md](../../docs/superpowers/specs/2026-10-20-meowdrobe-landing-design.md)
- Plan: [docs/superpowers/plans/2026-10-20-meowdrobe-landing.md](../../docs/superpowers/plans/2026-10-20-meowdrobe-landing.md)
- Design handoff: [docs/handoff-v15-README.md](../../docs/handoff-v15-README.md)
