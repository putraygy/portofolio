# Architecture Decisions (ADR Log) — PORTOFOLIO

Locked technical and product decisions. AI agents and developers must follow these without re-debating unless explicitly overridden.

## ADR-001: Semantic BEM CSS & Centralized `:root` Design Tokens (No Tailwind)
- **Date:** 2026-12-21
- **Status:** Accepted
- **Decision:** Style the entire application with semantic BEM-style CSS consuming `:root` variables in `src/styles/tokens.css`, documented in `DESIGN.md`. Do not add Tailwind CSS.
- **Consequences:** Preserves exact visual fidelity (liquid glass SVG filters, cursor border glow, dark-blue topographic palette) and keeps bundle size minimal and predictable.

## ADR-002: Lightweight History API Client Routing + Vercel Rewrite
- **Date:** 2026-12-21
- **Status:** Accepted
- **Decision:** Use lightweight `window.history` routing in `src/App.tsx` for `/` and `/project/:slug` (plus hash navigation `#Home`, `#About`, `#Experience`, `#Portofolio`, `#Contact`), paired with the catch-all rewrite in `vercel.json`.
- **Consequences:** Avoids adding a router dependency for a 2-view SPA; deep links require SPA fallback hosting configuration (`vercel.json` / local HTTP fallback in E2E).

## ADR-003: `src/services/storageService.ts` Persistence Abstraction
- **Date:** 2026-12-21
- **Status:** Accepted
- **Decision:** Route all contact messages, guestbook comments, likes, and avatar processing through async functions in `src/services/storageService.ts`. Use browser `localStorage` in M0 and swap the implementation to Supabase PostgreSQL + Storage + RLS in M5 without changing UI components.
- **Consequences:** Keeps UI decoupled from storage implementation and prevents premature backend complexity during baseline iteration.

## ADR-004: Zero-Dependency Verification Gates for M0 & Real-DB E2E for M5
- **Date:** 2026-12-21
- **Status:** Accepted
- **Decision:** For M0 (static SPA with `localStorage`), implement `lint` (`scripts/lint.mjs`) and `test:e2e` (`node --test` + hoisted `esbuild` for in-memory service bundling) without installing new npm dependencies. Once M5 introduces Supabase PostgreSQL, backend persistence E2E tests must run against a real Supabase/PostgreSQL test instance (no mocked DB).
- **Consequences:** Keeps `package.json` lean and builds fast while guaranteeing automated `lint`, `typecheck`, `build`, `e2e`, and `vibecode check` gates from day one.

## ADR-005: M5 Supabase Cloud Architecture, Studio Moderation & Anti-Spam
- **Date:** 2026-12-22
- **Status:** Accepted
- **Decision:** Provision a dedicated Supabase Cloud project (`portofolio`, ref `jumivzuatzcytdhsnrcq`, Free plan, `ap-southeast-1`) using dual-mode persistence inside `src/services/storageService.ts` (publishable key `VITE_SUPABASE_PUBLISHABLE_KEY`, `localStorage` fallback when unset). Enforce security via Postgres RLS + least-privilege `GRANT`/`REVOKE`, `app_metadata.role = 'admin'` predicate, `CHECK` constraints + hidden honeypot fields (`website`) for anti-spam, `SECURITY DEFINER` RPCs (`toggle_comment_like`, `get_visitor_liked_comment_ids`) with `SET search_path = ''`, and public Storage bucket `guestbook-avatars` without anonymous overwrite/delete or public bucket listing. Use Supabase Studio Dashboard for MVP moderation (skipping `/admin` `M5e`).
- **Consequences:** Zero frontend bundle auth complexity, atomic race-free like toggling, private contact messages unreadable by `anon`, and zero-downtime rollback by unsetting Vercel `VITE_SUPABASE_*` env vars.
- **M5f Update (2026-12-22):** Added Edge Function `cleanup-orphan-avatar` (guarded by `service_role`-only RPC `is_recent_orphan_avatar`, 10-minute unreferenced window) invoked on guestbook insert failure after avatar upload, plus `pg_net` + Supabase Vault `AFTER INSERT` trigger `contact_messages_after_insert_notify` calling Edge Function `notify-contact-message` -> Resend API (`RESEND_API_KEY`, skipping `@example.*` test addresses).

## ADR-006: Production Hosting, Custom Domains & GitHub Auto-Deploy
- **Date:** 2026-12-22
- **Status:** Accepted
- **Decision:** Deploy the production SPA on Vercel connected to GitHub repository `putraygy/portofolio` (branch `main` triggers automatic production build & deploy). Custom domains are registered via DomaiNesia and verified on Vercel:
  - **Primary Production Domain:** `https://www.dewaputu.my.id`
  - **One-Way Redirects -> `www.dewaputu.my.id`:** `dewaputu.my.id`, `dewaadnyana.my.id`, `www.dewaadnyana.my.id`
  - **Default Vercel Domain:** `portofolio-ten-delta-47.vercel.app`
- **Consequences:** Every push to `origin/main` immediately updates live production. Agents must never modify Vercel project settings, DNS/domain records, `.env*` files, or Supabase production configuration, and must not run `git push` without explicit user confirmation.
