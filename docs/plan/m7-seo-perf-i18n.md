# m7-seo-perf-i18n — Share Preview OG/Favicon/SEO, Lazy Loading, Interactive Tech Stack & ID/EN Toggle

**Spec Reference:** `DESIGN.md`, `index.html`, user request (options 1, 2, 4; skip option 3 `M4` projects)  
**Status:** `done`

## Acceptance Criteria
- [x] `public/favicon.svg`, `public/apple-touch-icon.png` (`180×180`), `public/og-image.png` (`1200×630`), `public/robots.txt`, and `public/sitemap.xml` exist on disk and serve HTTP `200` from `dist/`.
- [x] `index.html` includes favicon, apple-touch-icon, canonical URL (`https://www.dewaputu.my.id/`), Open Graph tags (`og:image`, `og:title`, `og:description`, `og:locale`), Twitter Card (`summary_large_image`), and valid JSON-LD `Person` schema.
- [x] `MiniTerminal`, `ProjectDetailPage`, and `ContactSection` are lazy-loaded via `React.lazy` + `Suspense`; `dist/index.html` does not eagerly modulepreload `supabase-vendor`.
- [x] `TechStackItem` includes factual `usageId` & `usageEn` notes; clicking/tapping any tile in the Tech Stack tab opens a clean `.tech-detail-panel` above the grid (desktop & mobile) and toggles closed cleanly.
- [x] Bilingual `ID` / `EN` switch in Navbar (desktop & mobile) persists via `localStorage` (`portfolio_lang`), syncs `document.documentElement.lang`, and translates all visible UI copy including `MiniTerminal` responses and relative comment timestamps.
- [x] Zero new npm dependencies; all gates (`lint`, `typecheck`, `build`, `test:e2e`, `vibecode check .`) and Desktop/Mobile Browser Visual QA pass with `0` `[OPEN]` UI bugs.

## Gate
- [x] `lint` (`npm run lint`)
- [x] `typecheck` (`npm run typecheck`)
- [x] `build` (`npm run build`)
- [x] `e2e` (`npm run test:e2e`)
- [x] `vibecode check` (`vibecode check .`)
- [x] Browser Visual QA (`docs/screens/problems.txt` has 0 `[OPEN]` items for this milestone)

## Slices
| Slice | Scope | Status |
| :--- | :--- | :--- |
| `M7a` | `public/favicon.svg`, `public/apple-touch-icon.png`, `public/og-image.png`, `public/robots.txt`, `public/sitemap.xml`, `index.html` OG/Twitter/canonical/JSON-LD | `done` |
| `M7b` | `React.lazy` + `Suspense` for `MiniTerminal`, `ProjectDetailPage`, and `ContactSection` (deferring `supabase-vendor`) + `ScrollTrigger.refresh()` on mount | `done` |
| `M7c` | `TechStackItem.usageId`/`usageEn` in `src/data/portfolio.ts` + interactive `.tech-detail-panel` in `PortfolioSection.tsx` | `done` |
| `M7d` | `src/utils/i18n.ts`, `src/hooks/useLanguage.tsx`, Navbar `ID`/`EN` toggle, wiring across all UI components & `executeTerminalCommand(..., lang)` | `done` |

## Schema / Assets
- Zero new npm dependencies.
- New static assets: `public/favicon.svg`, `public/apple-touch-icon.png`, `public/og-image.png`, `public/robots.txt`, `public/sitemap.xml`.
- New modules: `src/utils/i18n.ts`, `src/hooks/useLanguage.tsx`.
- No database, Supabase, `.env*`, or `storageService.ts` contract changes.

## API & UI Scope
- UI Routes: `/`, `/#About`, `/#Portofolio`, `/#Contact`, `/project/:slug`.
- No backend API changes.

## E2E Scenarios (`tests/e2e/m7-seo-perf-i18n.e2e-spec.ts`)
1. `public/` and `dist/` contain `favicon.svg`, `apple-touch-icon.png` (`180×180` PNG), `og-image.png` (`1200×630` PNG), `robots.txt`, and `sitemap.xml`, all served HTTP `200`.
2. `dist/index.html` includes icon, apple-touch-icon, canonical, `og:image`, `twitter:card`, parseable JSON-LD `Person` schema, and does NOT eagerly modulepreload `supabase-vendor`.
3. Every entry in `techStack` has non-empty `usageId` & `usageEn`.
4. `UI_COPY.id` and `UI_COPY.en` maintain key parity, `formatRelativeTime` works in both `'id'` and `'en'`, and `executeTerminalCommand('whoami', 'en')` returns English output.
