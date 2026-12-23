# m6-mobile-wow-polish — Mobile-First Wow, Translucent Folders, Achievements Removal & Mini-Terminal

**Spec Reference:** `DESIGN.md` §4–§6, user request (mobile-first polish, remove Achievements, translucent `GlassFolder`)  
**Status:** `done`

## Acceptance Criteria
- [x] `Lanyard3D` triggers an entrance pendulum impulse when `heroReady` becomes `true`, responds subtly to scroll velocity while in view, pauses WebGL rendering automatically when offscreen/tab hidden, plays flip SFX + haptic feedback, and displays a dismissible monospace hint (`Geser atau tap kartu`).
- [x] `HeroSection` transitions roles with a crisp deterministic cipher/packet-decode effect (`computeCipherText`) respecting `prefers-reduced-motion: reduce`.
- [x] `Achievements` / `Awards` is removed from UI (`ExperienceSection` renders 2 folders: `Projects`, `Certificates`; `PortfolioSection` renders 3 tabs in a single row on both desktop and mobile `<=600px`: `Projects`, `Certificates`, `Tech Stack`). `achievements` export remains `[]` in `src/data/portfolio.ts` for `m0` data test compatibility.
- [x] `GlassFolder` front pocket uses a translucent frosted dark-slate glass look so preview thumbnails are clearly visible behind it, with readable label/badge contrast and mobile scroll-peek (`data-peek`) + tap spring feedback.
- [x] `AboutSection` preserves M1 desktop hover reveal and adds WebKit-safe mobile tap-to-transform (`tap-on` / `tap-off` pure opacity/scale transition, no child `mask-image` on mobile) with dismissible `Tap foto` hint.
- [x] Interactive `MiniTerminal` opens from Navbar `>_` button (desktop & mobile) or `Ctrl+K`/`Cmd+K`, renders as centered modal on desktop and thumb-friendly Bottom Sheet with tappable quick-command chips (without auto-focusing keyboard) on mobile, and executes real portfolio commands.
- [x] `ScrollProgressBar` hairline (`3px`) tracks scroll progress via GPU `scaleX` with zero React re-renders per scroll frame.
- [x] `TopographicBg` adds lightweight click/tap elevation ripples (`sampleTopoRippleOffset`) while staying throttled and `prefers-reduced-motion`-safe.
- [x] `ContactSection` adds a 1-tap `Salin` email button with clipboard copy + fallback, `"Disalin"` state, SFX, and haptic feedback.
- [x] Route transitions between `/` and `/project/:slug` use the View Transitions API with graceful fallback and reduced-motion opt-out.
- [x] Zero new npm dependencies; all automated gates (`lint`, `typecheck`, `build`, `test:e2e`, `vibecode check .`) and Desktop/Mobile Browser Visual QA pass with `0` `[OPEN]` UI bugs.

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
| `M6a` | `haptics.ts`, `useSoundFx.tsx` (`playFlip`), `lanyardPhysics.ts` (`applyLanyardImpulse`, `computeScrollSwayImpulse`), `motionHelpers.ts` (`computeCipherText`, `computeScrollProgress`, `sampleTopoRippleOffset`), `Lanyard3D.tsx` entrance/scroll sway/offscreen pause/hint, `HeroSection.tsx` cipher decode | `done` |
| `M6b` | Remove `Achievements`/`Awards` from UI (`ExperienceSection`, `PortfolioSection`, 2-col folder grid & 3-col single-row tab bar), translucent `GlassFolder` + mobile scroll-peek, WebKit-safe `AboutSection` tap-to-transform + `Tap foto` hint | `done` |
| `M6c` | `terminalCommands.ts`, `MiniTerminal.tsx` (desktop `Ctrl+K` modal & mobile Bottom Sheet with quick-command chips), Navbar `>_` trigger | `done` |
| `M6d` | `ScrollProgressBar.tsx`, `TopographicBg.tsx` click/tap ripples, `ContactSection.tsx` 1-tap copy email, `App.tsx` View Transitions API | `done` |

## Schema / Assets
- Zero new npm dependencies.
- Pure helpers added: `src/utils/haptics.ts`, `src/utils/terminalCommands.ts`, and pure functions appended to `src/utils/motionHelpers.ts` and `src/components/lanyardPhysics.ts`.
- New UI components: `src/components/MiniTerminal.tsx`, `src/components/ScrollProgressBar.tsx`.
- No database, Supabase, `.env*`, or `storageService.ts` changes.

## API & UI Scope
- UI Routes: `/`, `/#About`, `/#Portofolio`, `/#Contact`, `/project/:slug`.
- No backend API changes.

## E2E Scenarios (`tests/e2e/m6-mobile-wow-polish.e2e-spec.ts`)
1. `applyLanyardImpulse` and `computeScrollSwayImpulse` enforce bounds, respect `reducedMotion`/`isDragging`, guard non-finite inputs, and keep simulation finite.
2. `computeCipherText`, `computeScrollProgress`, and `sampleTopoRippleOffset` behave deterministically and guard edge cases.
3. `executeTerminalCommand` handles `whoami`, `neofetch`, `ls projects`, `certs`, `ping`, `contact`, `sudo hire-me`, `cd about`, `clear`, and unknown commands cleanly.
4. Built `dist/` CSS & HTML bundles contain `.scroll-progress-bar`, `.mini-terminal`, translucent `.gf-front` (`backdrop-filter`), `.gf-root[data-peek`, `.about-portrait-stage[data-spider-mode='tap-on']`, 3-column `.portfolio-tab-bar`, 2-column `.experience-stats`, and return HTTP 200 for `/` and `/project/ud-surya-grafika-company-profile`.
