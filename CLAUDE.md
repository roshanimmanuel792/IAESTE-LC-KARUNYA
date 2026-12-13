# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Astro dev server
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the built site

- `npm run db:local` / `npm run db:remote` — apply `migrations/` to the local or production D1 database
- `npm run deploy` — build and `wrangler deploy` to Cloudflare Workers
- `npm run check:verify` — self-check for the Factsheet/PUL document rules

Requires Node >=22.12. No test runner or linter. Hosted on Cloudflare Workers (`@astrojs/cloudflare`): public pages are prerendered; `/offers` and `/portal` render on demand and use the D1 (`DB`, offers/applications/rate-limit counters) and KV (`FILES`, uploaded documents) bindings from `wrangler.jsonc`, read via `cloudflare:workers`. Secrets: `.env` locally, `wrangler secret put` in production (`PORTAL_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ITDA_SUPER_UNLOCK`). Set `SITE_URL` at build time once the domain is live.

Portal sign-in is Google OAuth (`src/lib/auth.ts`, routes in `src/pages/portal/auth/`), limited to verified `@karunya.edu.in` accounts that are also rows in the D1 `members` table. `src/middleware.ts` loads the member on every `/portal` request; `role` (member/admin/outgoing/hr/super) gates `/portal/<portfolio>`. Admin manages members (CSV import, roles) in `/portal/admin`. Students apply at `/portal/apply/[id]`; public `/offers` pages only link there. Pure rules live in `src/lib/members.ts` so `npm run check:verify` can test them without Cloudflare.

Document checks (`src/lib/verify.ts`) run in the student's browser, because the free Workers plan allows 10 ms CPU per request and PDF parsing needs more; the server only checks file type, size, duplicates and deadlines. Never import `verify.ts` from server code (it would pull the PDF reader into the Worker bundle).

Free-plan guard (`src/lib/db.ts`): KV allows 1 GB and 1,000 writes a day, so uploads pause at 900 MB stored or 300 applications a day, and files are capped at 2 MB. Admin's workflow per offer is review → Select → download the Excel (CSV) sheet → delete the offer, which removes its documents and frees space. Offer deadlines are a date and time in India time; applications are still accepted for `graceHours` (2) after it (`closesAt` in `members.ts`), and Admin can close an offer early or reopen it with a new deadline.

## Architecture

Static Astro 7 site for IAESTE LC Karunya (no framework islands). Pages in `src/pages/` (`programs/[slug].astro` is the dynamic program page), all wrapped by `src/layouts/Layout.astro`, which also enables Astro's `ClientRouter` (view transitions) and hover prefetching.

**Content lives in `src/data/*.ts`** (`site.ts` for org info/nav/CTA, plus `programs`, `people`, `gallery`, `news`, `stats`). Edit data there rather than in pages. Values marked `PLACEHOLDER` (Events/Culture gallery photos) await committee confirmation. To add a gallery photo: put the image in `src/assets/`, import it in `gallery.ts`, add an entry; the first photo per category is that category's cover.

**Motion layer (`src/motion/`)** is GSAP (ScrollTrigger + SplitText), booted once from `index.ts` on `astro:page-load` and reverted on `astro:before-swap` so it survives view-transition navigation. It uses `gsap.matchMedia` with `motion` / `desktop` / `finePointer` conditions (`tokens.ts`): reduced-motion users get a static, fully readable page, and desktop-only effects (parallax, split story) are gated. An inline script in `Layout.astro` hides animatable content pre-paint only when motion is allowed, with a failsafe reveal if JS never boots — keep this in sync when changing reveal behavior.

Styling is a single `src/styles/global.css`; fonts come from `@fontsource-variable` packages.

## Repo notes

- `.cursor/rules/graphify.mdc` references a `graphify` knowledge-graph CLI (`graphify-out/`); it is a Cursor convention, not required here.
- `dist/`, `.astro/`, and `graphify-out/` are generated.
