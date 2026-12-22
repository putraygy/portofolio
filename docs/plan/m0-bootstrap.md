# m0-bootstrap — Portfolio Baseline, VibeCode Scaffold & Verification Harness

**Spec Reference:** `DESIGN.md`, `docs/architecture.md`, `docs/build-spec.md`  
**Status:** `done`

## Acceptance Criteria
- [x] Core Dark Interactive Portfolio SPA compiles strictly (`tsc -b && vite build`) with all routes/sections intact.
- [x] VibeCode scaffold initialized and all 8 required spec documents aligned with `PORTOFOLIO` & `DESIGN.md`.
- [x] Automated `lint` (`scripts/lint.mjs`) and `test:e2e` (`tests/e2e/m0-bootstrap.e2e-spec.ts`) gates added to `package.json` without breaking `npm run build`.
- [x] `vibecode check .` passes with `8/8` required files, `1` valid milestone plan, and `0` `[OPEN]` UI bugs.

## Gate
- [x] `lint` (`npm run lint`)
- [x] `typecheck` (`npm run typecheck`)
- [x] `build` (`npm run build`)
- [x] `e2e` (`npm run test:e2e`)
- [x] `vibecode check` (`vibecode check .`)

## Slices
| Slice | Scope | Status |
| :--- | :--- | :--- |
| `M0a` | Core Portfolio SPA, Design System (`DESIGN.md`, `src/styles/*`), 3D/Motion/Audio Components & `storageService.ts` | `done` |
| `M0b` | VibeCode Spec Scaffold (`AGENTS.md`, `GEMINI.md`, `docs/*`), `scripts/lint.mjs`, `tests/e2e/m0-bootstrap.e2e-spec.ts`, & `package.json` Gate Scripts | `done` |

## Schema
Client-side `localStorage` keys managed exclusively by `src/services/storageService.ts`:
- `portfolio_contact_messages`: `ContactMessage[]` (`{ id, name, email, message, createdAt }`)
- `portfolio_guestbook_comments_v2`: `GuestbookComment[]` (`{ id, author, message, avatarUrl?, isAdmin?, likes, likedByMe?, createdAt }`)
- `portfolio_liked_comments_v2`: `string[]` (comment IDs liked by the current browser)

TypeScript input payloads:
- `ContactPayload`: `{ name: string; email: string; message: string }`
- `NewCommentPayload`: `{ author: string; message: string; avatarFile?: File | null }`

## API & UI Scope
- **UI Routes:** `/` (`#Home`, `#About`, `#Experience`, `#Portofolio`, `#Contact`) and `/project/:slug` (with not-found fallback and `vercel.json` catch-all rewrite).
- **Service Operations (`src/services/storageService.ts`):**
  - `submitContactMessage(payload)`
  - `getComments()`
  - `addComment(payload)`
  - `toggleCommentLike(id)`
  - `formatRelativeTimeId(isoString)`

## E2E Scenarios (`tests/e2e/m0-bootstrap.e2e-spec.ts`)
1. **Built SPA & Vercel Rewrite HTTP Smoke (`dist/`):** Real `node:http` server serving `dist/` with SPA fallback verifies `GET /` (`200`, contains `<div id="root">`, referenced JS/CSS assets return `200`), `GET /project/ud-surya-grafika-company-profile` (`200` SPA fallback), `GET /assets/profile.jpg` (`200`), `GET /assets/project-surya-grafika.png` (`200`), and `vercel.json` catch-all rewrite rule.
2. **Portfolio Data & Asset Integrity (`src/data/portfolio.ts`, `src/data/profile.ts`):** Verifies unique URL-safe project slugs, valid `techStack` references against `techMap`, and existence of all referenced local `/assets/*` files in `public/`.
3. **`storageService.ts` End-to-End Flows:** Bundles `src/services/storageService.ts` in memory via `esbuild` and tests against a fresh in-memory `localStorage` shim — happy paths (`submitContactMessage`, `getComments` starting empty and purging legacy dummy keys, `addComment` prepending new comments, `toggleCommentLike` increment/decrement & `likedByMe` flag, `formatRelativeTimeId`) and validation rejections (blank contact fields, empty comment author/message).
