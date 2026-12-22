# Local Setup & Verification — PORTOFOLIO

## 1. Prerequisites
- Node.js >= 20 LTS (tested on Node v26)
- npm >= 10
- *(No local PostgreSQL required for M0; Supabase/PostgreSQL will be introduced in `M5`.)*

## 2. Development Commands
```bash
npm install
npm run dev       # Start Vite dev server
npm run preview   # Preview production dist/ bundle locally
```

## 3. Standard Quality Gate Commands
```bash
npm run lint
npm run typecheck
npm run build
npm run test:e2e
vibecode check .
```

> Run `npm run build` before `npm run test:e2e` because the M0 E2E smoke suite serves the built `dist/` bundle.
