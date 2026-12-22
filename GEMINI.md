# GEMINI.md — PORTOFOLIO

Follow all engineering rules, workflow gates, and documentation requirements defined in [AGENTS.md](./AGENTS.md) and design standards in [DESIGN.md](./DESIGN.md).

Quick checklist before every task:
- Read `DESIGN.md`, `src/styles/tokens.css`, `docs/roadmap.md`, `docs/decisions.md`, and the active `docs/plan/mX-*.md`.
- Work one slice at a time and keep persistence isolated in `src/services/storageService.ts`.
- Do not mark any slice complete without passing `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `vibecode check .`, and browser Visual QA (`docs/screens/problems.txt`).

Production & Deployment Context (see `ADR-006` in `docs/decisions.md`):
- GitHub repo: `putraygy/portofolio` (branch `main` auto-deploys to Vercel).
- Primary live URL: `https://www.dewaputu.my.id` (DomaiNesia DNS; one-way redirects from `dewaputu.my.id`, `dewaadnyana.my.id`, `www.dewaadnyana.my.id`; Vercel default: `portofolio-ten-delta-47.vercel.app`).
- Static content (`projects`, `certificates`, `achievements`) lives in `src/data/portfolio.ts` + `public/assets/...`; Supabase is used only for Contact, Guestbook, Likes, and Guestbook Avatars.
- Safety guardrail: Never modify Vercel/DNS/domain settings, `.env*`, or Supabase config, and never `git push` / deploy without explicit user confirmation.
