# Master Build Specification — PORTOFOLIO

**Version:** 1.0  
**Updated:** 2026-12-22

## 1. Roles & Access Model
### Current Mode (M0 — Client-Side Local Mode)
- Public SPA with no login required.
- All visitors can browse all portfolio sections and project details.
- Contact submissions, guestbook comments, and comment likes persist per browser via `src/services/storageService.ts` using `localStorage`; guestbook starts empty on `_v2` keys and clears legacy seeded keys automatically.

### Planned M5 Supabase RLS / RBAC Matrix
| Role | Contact Messages | Guestbook Comments | Comment Likes | Avatar Uploads |
| :--- | :--- | :--- | :--- | :--- |
| `anon` (Public) | `Create` only | `Read`, `Create` (non-admin) | `Update` (toggle) | `Create` (size/type validated) |
| `admin` (Owner) | `Read`, `Delete` | `Read`, `Create`, `Update` (pin), `Delete` | `Update` | `Read`, `Delete` |

## 2. Functional Modules

### §2.1 App Shell, Routing & Design System
- **Files:** `src/App.tsx`, `DESIGN.md`, `src/styles/tokens.css`, `src/styles/effects.css`, `src/styles/global.css`, `src/components/Preloader.tsx`, `src/components/TopographicBg.tsx`, `src/components/Navbar.tsx`, `src/hooks/useLenis.ts`, `src/hooks/useCursorGlow.ts`, `src/hooks/useSoundFx.tsx`, `vercel.json`.
- History API routing supporting `/` and `/project/:slug` (`popstate` synced) with Vercel catch-all SPA rewrite (`/(.*)` -> `/index.html`).
- Hash section navigation (`#Home`, `#About`, `#Experience`, `#Portofolio`, `#Contact`) with smooth Lenis scrolling offset (`-68px` for anchored sections, `0` for `#Home`).
- Procedural Web Audio API SFX (`click`, `hover`, `tab`, `success`) with persistent mute toggle in `Navbar`.
- Cursor-reactive border glow (`.border-glow-card` via `--cursor-x`, `--cursor-y`, `--glow-opacity`) and SVG liquid glass filter (`.glass-surface`).

### §2.2 Hero & About
- **Files:** `src/sections/HeroSection.tsx`, `src/components/Lanyard3D.tsx`, `src/sections/AboutSection.tsx`, `src/data/profile.ts`.
- Interactive Three.js 3D lanyard ID card with procedural canvas textures, curved ribbon strap (`CatmullRomCurve3`), and damped spring/pendulum drag physics.
- About section with centered `About Me` title, subtle topographic contour line backdrop, and 3-column split (left greeting/name stack + `Hubungi Saya` CTA, center borderless 4:5 transparent cutout portrait `profile-nobg.png` with dual reveal over Iron Man Mark 85 armor `ironman-suit.png` — crosshair-tracked `radial-gradient` spotlight on hover plus scroll-driven expansion to full-body armor, right 2-paragraph bio with lead highlight + `Lihat Projek` CTA) sourced from `src/data/profile.ts`.

### §2.3 Experience, Interactive Folder & Spotify
- **Files:** `src/sections/ExperienceSection.tsx`, `src/components/GlassFolder.tsx`, `src/sections/SpotifySection.tsx`, `src/data/experience.ts`.
- Education timeline (`Telkom University`, `SMK N 3 Singaraja`) and Experience timeline (`PT Telkom Indonesia`, `Martech Hackathon`, `Adaptive Network Laboratory`).
- 3D Glass Folder (`GlassFolder.tsx`) deep-linking directly into specific `#Portofolio` tabs.
- Spotify embedded playlist section sourced from `profile.spotify`.

### §2.4 Portfolio Showcase & Project Detail Page
- **Files:** `src/sections/PortfolioSection.tsx`, `src/pages/ProjectDetailPage.tsx`, `src/components/TechIcon.tsx`, `src/data/portfolio.ts`.
- Sliding 4-tab bar (`role="tablist"`): `projects`, `certificates`, `achievements`, `tech`.
- Certificate and achievement cards open an accessible lightbox preview modal (`role="dialog"`, `aria-modal="true"`).
- `achievements` renders a clear empty state (`role="status"`) when the array is empty.
- Project Detail route (`/project/:slug`) displays category/year badges, summary, full description, features list, tech chips via `techMap`, image preview, and a not-found fallback when slug is invalid. Placeholder links (`#`) render with `(Menyusul)`, `aria-disabled="true"`, and prevent navigation.

### §2.5 Contact Form & Guestbook (`storageService.ts`)
- **Files:** `src/sections/ContactSection.tsx`, `src/services/storageService.ts`.
- **Contact Form (`submitContactMessage`):** Trims and requires non-empty `name`, `email`, and `message`; stores entries in `localStorage` key `portfolio_contact_messages`.
- **Guestbook (`getComments`, `addComment`, `toggleCommentLike`):**
  - Uses `portfolio_guestbook_comments_v2` and `portfolio_liked_comments_v2`, starts empty (no dummy seeded comments), and purges legacy `portfolio_guestbook_comments` / `portfolio_liked_comments` keys on read.
  - Validates non-empty `author` and `message`; prepends new visitor comments directly below any pinned `isAdmin: true` comments.
  - Optional avatar upload validated for `image/*` MIME type and max `5 MB`, center-cropped & resized to `128x128` JPEG DataURL (`0.82` quality).
  - Like toggle tracks IDs in `portfolio_liked_comments_v2` and updates `likes` (`>= 0`) and `likedByMe`.
  - Pagination reveals `4` comments initially and loads `+4` per click.
  - Relative Indonesian timestamps formatted by `formatRelativeTimeId`.

## 3. Non-Functional Requirements
- **Design Consistency:** Semantic BEM CSS (no Tailwind), backed strictly by `DESIGN.md` and `src/styles/tokens.css`.
- **Type Safety:** Strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`) across `tsconfig.app.json` and `tsconfig.node.json`.
- **Motion & Accessibility:** Respects `prefers-reduced-motion`; semantic roles and labels (`tablist`, `tab`, `dialog`, `aria-modal`, `aria-label`, `aria-disabled`).
- **Performance:** Vite manual vendor chunks (`react-vendor`, `three-vendor`, `gsap-vendor`), lazy-loaded portfolio card images, and skeleton shimmer placeholders.
- **Persistence Portability:** UI calls only async functions exported from `src/services/storageService.ts` so `M5` can swap in `@supabase/supabase-js` with zero UI rewrites.
- **Verification Gates:** Every milestone passes `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, and `vibecode check .`.
