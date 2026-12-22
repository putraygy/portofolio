# Architecture Specification — PORTOFOLIO

**Updated:** 2026-12-22

## 1. System Topology
### Current V1 (M0 — Static SPA + Local Persistence)
```text
[ Browser / Visitor ]
        │
        ▼  (Vercel SPA Rewrite: vercel.json)
[ React 19 + Vite 6 SPA ]
   ├── UI: src/pages/*, src/sections/*, src/components/*
   ├── Styling: DESIGN.md -> src/styles/{tokens,effects,global}.css (BEM CSS)
   ├── Static Data: src/data/{profile,portfolio,experience}.ts
   └── Persistence Boundary: src/services/storageService.ts ──▶ window.localStorage
```

### Planned M5 (Supabase Backend Migration)
```text
[ React 19 + Vite 6 SPA ]
   └── src/services/storageService.ts ──HTTPS/RLS──▶ [ Supabase PostgreSQL + Storage ]
```

## 2. Tech Stack
| Layer | Choice | Notes |
| :--- | :--- | :--- |
| UI Framework | React `^19.1.0` + React DOM `^19.1.0` | Functional components + hooks |
| Language | TypeScript `~5.8.3` | Strict mode (`tsconfig.app.json` / `tsconfig.node.json`) |
| Build Tool | Vite `^6.3.5` (`@vitejs/plugin-react` `^4.4.1`) | Target `es2020`, manual chunks (`react-vendor`, `three-vendor`, `gsap-vendor`) |
| 3D & Graphics | Three.js `^0.175.0` | Interactive 3D lanyard card (`Lanyard3D.tsx`) |
| Animation & Scroll | GSAP `^3.12.7` + Lenis `^1.2.3` | ScrollTrigger reveals synced with Lenis smooth scroll |
| Icons | Lucide React `^0.511.0` | UI icons alongside custom `TechIcon.tsx` SVGs |
| Styling | Semantic BEM CSS | `:root` tokens in `src/styles/tokens.css` per `DESIGN.md` (no Tailwind) |
| Hosting | Vercel (`vercel.json`) | Catch-all rewrite to `/index.html` for `/project/:slug` |
| Persistence (M0 / M5) | `localStorage` (M0) -> Supabase PostgreSQL + Storage (M5) | Isolated behind `src/services/storageService.ts` |
| Verification | `scripts/lint.mjs` + `node --test` + `esbuild` + `vibecode check` | Zero extra dev dependencies in M0 |

## 3. Directory Layout
```text
PORTOFOLIO/
├── public/assets/           # Static SVGs and profile image (/assets/*)
├── scripts/                 # Zero-dependency lint script (lint.mjs)
├── src/
│   ├── components/          # Reusable UI (Navbar, Footer, Lanyard3D, GlassFolder, etc.)
│   ├── data/                # Centralized portfolio content (profile, portfolio, experience)
│   ├── hooks/               # useCursorGlow, useLenis, useSoundFx
│   ├── pages/               # HomePage, ProjectDetailPage
│   ├── sections/            # Hero, About, Experience, Spotify, Portfolio, Contact
│   ├── services/            # storageService.ts (Supabase-ready adapter)
│   └── styles/              # tokens.css, effects.css, global.css
├── tests/e2e/               # Milestone E2E gate specs (*.e2e-spec.ts)
├── docs/                    # VibeCode specs, roadmap, decisions, plans, visual QA log
├── DESIGN.md                # Design system specification
├── vercel.json              # SPA rewrite rule
└── vite.config.ts           # Vite build & manual chunk configuration
```

## 4. Portability & Deployment
- All personal/portfolio copy lives in `src/data/*.ts`.
- All persistence lives behind `src/services/storageService.ts` so Supabase (`M5`) can replace `localStorage` without modifying UI components.
- Static production output in `dist/` deploys directly to Vercel (or any static host with SPA fallback to `index.html`).
