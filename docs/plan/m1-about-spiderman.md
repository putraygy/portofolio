# m1-about-spiderman — 3-Column About Me Cutout & Crosshair Iron Man Reveal

**Spec Reference:** `docs/build-spec.md` §2.2, `DESIGN.md` §4  
**Status:** `done`

## Acceptance Criteria
- [x] `#About` renders the 3-column dark editorial layout matching the user's reference screenshot: centered `About Me` title, left column (`Hi, I'm`, 2-line name gradient, `Hubungi Saya` button), center borderless transparent cutout portrait with soft bottom fade, right column (2 bio paragraphs with bolded lead highlight, `Lihat Projek` button).
- [x] Hovering / moving the pointer (with `cursor: crosshair`) over the face or torso reveals a smooth, circular, silhouette-clipped Iron Man Mark 85 armor layer (`ironman-suit.png`) via `radial-gradient` `mask-image` tracked with `requestAnimationFrame` lerp (`--reveal-x`, `--reveal-y`, `--reveal-r`, `--reveal-alpha`, `--base-opacity`, `--rim-alpha`), while scrolling `#About` upward smoothly expands/fades the layer to full-body armor across the entire silhouette (snapping immediately under `prefers-reduced-motion: reduce`).
- [x] Subtle inline SVG topographic contour lines sit behind the About Me portrait/section.
- [x] Pixel-aligned 32-bit RGBA PNG assets `public/assets/profile-nobg.png` (generated from `public/assets/profile.jpg` via `scripts/remove_bg.py`) and `public/assets/ironman-suit.png` (Iron Man Mark 85 armor layer replacing earlier `spiderman-suit.png`) exist with identical `720×900` dimensions and transparent backgrounds, old `about-portrait.png` and `about-spiderman.png` are removed, while `public/assets/profile.jpg` remains untouched.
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
| `M1a` | Portrait crop, chroma-key studio cutout & pose-locked Iron Man Mark 85 PNG assets + `src/data/profile.ts` | `done` |
| `M1b` | 3-column `AboutSection.tsx`, BEM CSS in `src/styles/global.css`, & crosshair reveal physics | `done` |
| `M1c` | `tests/e2e/m1-about-spiderman.e2e-spec.ts`, docs sync, automated gates & Browser Visual QA | `done` |

## Schema / Assets
- `public/assets/profile-nobg.png`: 720×900 32-bit RGBA transparent cutout of Dewa created from `public/assets/profile.jpg` via `scripts/remove_bg.py` (`rembg` + `Pillow` + `numpy`).
- `public/assets/ironman-suit.png`: 720×900 32-bit RGBA Iron Man Mark 85 armor layer replacing the earlier `spiderman-suit.png` asset (smoothly faded bottom, aligned to `profile-nobg.png`).
- `public/assets/profile.jpg`: Retained untouched for `m0-bootstrap` compatibility and source cutout input.
- Removed old Nano Banana assets: `public/assets/about-portrait.png`, `public/assets/about-spiderman.png`.
- `src/data/profile.ts` fields added/updated:
  - `aboutGreeting: "Hi, I'm"`
  - `aboutNameLines: ['Dewa Putu', 'Putra Adnyana'] as const`
  - `aboutLeadHighlight: 'Teknik Telekomunikasi'`
  - `portraitMain: '/assets/profile-nobg.png'`
  - `portraitAlt: '/assets/ironman-suit.png'`

## API & UI Scope
- UI Section: `/#About` (`src/sections/AboutSection.tsx`, `src/utils/aboutReveal.ts`, `src/styles/global.css`).
- No backend API or `storageService.ts` changes.

## E2E Scenarios (`tests/e2e/m1-about-spiderman.e2e-spec.ts`)
1. `profile.portraitMain` and `profile.portraitAlt` point to `/assets/profile-nobg.png` and `/assets/ironman-suit.png`, and old assets (`about-portrait.png`, `about-spiderman.png`) do not exist.
2. Both PNG files exist in `public/assets/`, have valid PNG signatures (`89 50 4E 47`), identical `720×900` dimensions in IHDR, and RGBA color type (`6`).
3. `src/utils/aboutReveal.ts` scroll reveal progress and full-reveal radius math pass boundary/monotonic checks.
4. Built `dist/` serves `/assets/profile-nobg.png` and `/assets/ironman-suit.png` with HTTP `200` and `Content-Type: image/png` over a real local `node:http` server.
