# E2E Test Suite — PORTOFOLIO

Every milestone in `docs/plan/` must have a matching `*.e2e-spec.ts` file here.

## Rules
1. **M0 (Static SPA + `localStorage`):** Uses Node's built-in `node:test` runner and hoisted `esbuild` to verify the built `dist/` SPA + Vercel rewrite fallback over a real local HTTP server, data/asset integrity, and `storageService.ts` end-to-end flows (happy path + validation errors).
2. **M2+ (Supabase PostgreSQL):** Once Supabase is wired into `src/services/storageService.ts`, database/RLS E2E tests must run against a **real Supabase/PostgreSQL test instance** (no mocked DB).
3. **Minimum Coverage per Module:**
   - Happy path (render/navigation, create/read/toggle state)
   - Negative/validation errors (empty inputs, invalid slugs, missing assets)
   - Access/RLS enforcement (`401`/`403` once M2 backend is active)
