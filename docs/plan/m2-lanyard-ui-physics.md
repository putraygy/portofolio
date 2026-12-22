# m2-lanyard-ui-physics — Realistic 3D Lanyard UI & Pendulum Physics

**Spec Reference:** `DESIGN.md` §4, `https://www.alfari.my.id/` reference inspection  
**Status:** `done`

## Acceptance Criteria
- [x] Hero 3D lanyard matches the reference screenshot UI 100%: beveled dark charcoal holder (`#262429`) with top punch-hole slot, silver split key-ring & brushed rectangular strap clamp, wide flat matte-black woven ribbon strap with white `"Dewa Putra"` branding & circular monogram, cream retro-editorial front card (`JUNIOR`, `TELKOM UNIVERSITY BANDUNG` crest, bold condensed `ENGINEER`, Dewa cutout portrait overlapping headline, dark blue wave square, tilted `DEWA PUTU PUTRA ADNYANA` name bar, vertical `TEKNIK TELEKOMUNIKASI`, navy `PORTFOLIO` + `Don't repeat yourself` + silver ring footer), and matching unmirrored QR back card.
- [x] Full-hero overlay on desktop lets the user drag the card far across the hero section while hero CTAs and social links remain 100% clickable via raycast-driven dynamic `pointer-events`.
- [x] Coupled rigid-body + 5-node strap physics (`src/components/lanyardPhysics.ts`) produces snappy, realistic pull-and-release pendulum return (~300–450 ms return arc, slight natural overshoot, settles cleanly in ~1.0–1.5 s) plus click-to-flip 180° Y rotation with visible strap twist.
- [x] Mobile (`<=900px`) centers the lanyard above the hero copy without horizontal clipping while preserving vertical page scrolling (`touch-action: pan-y` outside card hit).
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
| `M2a` | Milestone plan scaffold + deterministic coupled rigid-body rope physics (`src/components/lanyardPhysics.ts`) | `done` |
| `M2b` | `Oswald` font in `index.html`, rebuilt `Lanyard3D.tsx` (hardware, ribbon, procedural 1024×1536 front/back art, studio lighting), `HeroSection.tsx` & `src/styles/global.css` full-hero overlay | `done` |
| `M2c` | `tests/e2e/m2-lanyard-ui-physics.e2e-spec.ts`, automated gates, Browser Visual QA & doc sync | `done` |

## Schema / Assets
- Dependencies: `three@0.175.0`, `qrcode` (plus `@types/qrcode` dev dependency) for real scannable ISO 18004 QR code generation on the card back.
- Reuses existing `public/assets/profile-nobg.png` (transparent cutout of Dewa) as the layered foreground portrait on the card front.
- Uses official `public/assets/logos/telkom-university.png` (`profile.lanyardOrgLogo`, cropped to the emblem mark above the wordmark) as the top-right crest beside `TELKOM / UNIVERSITY / BANDUNG` on both front and back card textures.
- Adds `Oswald:wght@600;700` to the existing Google Fonts stylesheet link in `index.html`.
- `src/components/lanyardQr.ts` derives the QR target (`https://www.instagram.com/putraadnyana000` / `@putraadnyana000`) directly from `src/data/profile.ts` using Error Correction Level `M` and renders it with an integer cell size and 4-module quiet zone in `Lanyard3D.tsx`.
- No `M1` files modified.

## API & UI Scope
- UI Section: `/#Home` (`src/sections/HeroSection.tsx`, `src/components/Lanyard3D.tsx`, `src/components/lanyardPhysics.ts`, `src/styles/global.css`, `index.html`).
- No backend API or `storageService.ts` changes.

## E2E Scenarios (`tests/e2e/m2-lanyard-ui-physics.e2e-spec.ts`)
1. Pull card `-4.0` units left via `startDrag`/`moveDrag`, release via `endDrag`, step `1/60s` frames: verify fast pendulum return toward anchor within `0.45s`, finite bounded strap nodes, and damped settling within `2.2s`.
2. Call `triggerFlip()` twice: verify card yaw approaches `Math.PI` (back face visible) after `1.2s` and returns toward `0` (front face visible) on second flip, with matching strap twist angle.
3. Verify `src/components/lanyardQr.ts` targets Dewa's Instagram URL from `profile.ts` and generates a valid ISO 18004 Version 3 (`29×29`) QR matrix with proper finder patterns, 1-module separators, timing patterns, and fixed dark module.
4. Verify built `dist/index.html` includes the `Oswald` font link and serves cleanly over HTTP.
