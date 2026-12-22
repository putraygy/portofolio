# m3-motion-choreography — Motion & Choreography (`alfari.my.id` Reference)

**Spec Reference:** `DESIGN.md` §6, `https://www.alfari.my.id/` motion inspection  
**Status:** `done`

## Acceptance Criteria
- [x] Preloader entrance (`welcomeLoaderIn`), GPU `scaleX` progress bar, and `700ms` curtain slide-out (`--ease-curtain`) coordinate cleanly with Hero reveal (`heroReady`).
- [x] GSAP `ScrollTrigger` section choreography reveals `#About`, `.experience-section`, `.spotify-section`, `#Portofolio`, and `#Contact` once with `clearProps: 'transform,opacity'`, without touching `.about-portrait-stage` or M1/M2 physics.
- [x] Portfolio tab switches animate panel items cleanly and call `ScrollTrigger.refresh()` so `#Contact` trigger positions remain accurate.
- [x] `ProjectDetailPage` animates breadcrumb, info stack, and preview card on mount/slug change.
- [x] About portrait includes subtle idle Spider-Man peek (`idleSpiderPeek`) only while in view and idle, disabled on hover/scroll and `prefers-reduced-motion: reduce`.
- [x] Interactive `GlassFolder` adds one-shot scroll-in multi-part assembly (`data-entered`), pointer-driven 3D tilt & specular sheen, spring front-pocket hinge, and fanned preview sheets.
- [x] Cursor radial border glow (`.border-glow-card::before`) wired via `useCursorGlow()` on `.exp-row`, `.project-card`, `.tech-tile`, and `.detail-tech-chip`.
- [x] Tactile micro-interactions (bottom-up fill wipes, navbar pill spring, mobile menu scale, project card lift & diagonal shine sweep, media/tech/exp hovers, lightbox enter & close spin, contact social horizontal wipe, guestbook heart pop, footer top button nudge).
- [x] Full `prefers-reduced-motion: reduce` support and zero new npm dependencies.
- [x] Subtle desktop-only scroll parallax (`M3d`): topographic contour scroll offset (`0.18x`), Hero depth split (`.hero-content` / `.hero-lanyard-stage`), and Portfolio project card inner-image parallax (`--media-parallax-y`), disabled on `<=767px` and `prefers-reduced-motion: reduce`, with `.about-portrait-stage` untouched.
- [x] All automated gates (`lint`, `typecheck`, `build`, `test:e2e`, `vibecode check .`) and desktop/mobile Browser Visual QA pass with `0` `[OPEN]` UI bugs.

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
| `M3a` | Milestone scaffold, motion tokens (`tokens.css`), `motionHelpers.ts`, Preloader curtain + `heroReady`, GSAP `ScrollTrigger` reveals (`HomePage`, `PortfolioSection`, `ProjectDetailPage`), About idle Spider-Man peek | `done` |
| `M3b` | 3D `GlassFolder` assembly/tilt/spring, `.border-glow-card` cursor glow wiring, tactile micro-interactions (`effects.css`, `global.css`, `useCursorGlow.ts`) | `done` |
| `M3c` | `tests/e2e/m3-motion-choreography.e2e-spec.ts`, automated gates, Browser Visual QA & doc sync | `done` |
| `M3d` | Subtle desktop-only scroll parallax for `TopographicBg`, Hero depth split, and Portfolio project card inner-image parallax (`computeTopoParallaxOffset`, E2E & Visual QA) | `done` |

## Schema / Assets
- Zero new npm dependencies (reuses `gsap@3.12.7` + `ScrollTrigger` and `lenis@1.2.3`).
- Adds pure helper module `src/utils/motionHelpers.ts`.
- No M1 (`src/utils/aboutReveal.ts`) or M2 (`src/components/Lanyard3D.tsx`, `src/components/lanyardPhysics.ts`) logic modified.

## API & UI Scope
- UI Routes: `/`, `/#About`, `/#Portofolio`, `/#Contact`, `/project/:slug`.
- No backend API or `storageService.ts` changes.

## E2E Scenarios (`tests/e2e/m3-motion-choreography.e2e-spec.ts`)
1. `computePreloaderScale` clamps `[0, 1]` and guards zero/negative/NaN totals.
2. `computeFolderTilt` computes normalized `px`/`py` in `[-1, 1]` and `specX`/`specY` in `[0, 100]`, clamping out-of-bounds pointers and guarding zero rects.
3. Built CSS asset in `dist/assets/*.css` includes motion tokens, keyframes (`welcomeLoaderIn`, `portfolioProjectShine`, `idleSpiderPeek`, `lightboxDialogIn`, `heartPop`), `.border-glow-card`, `.gf-root[data-entered`, and `prefers-reduced-motion`.
4. Local HTTP server serves `/` and `/project/ud-surya-grafika-company-profile` with HTTP `200` and reachable JS/CSS bundles.
5. `computeTopoParallaxOffset` returns `scrollY * factor` on desktop (`>767px`), `0` on mobile (`<=767px`), and guards negative/zero/non-finite inputs; built CSS includes `--media-parallax-y`.
