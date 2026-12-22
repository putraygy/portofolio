# GEMINI.md — PORTOFOLIO

Follow all engineering rules, workflow gates, and documentation requirements defined in [AGENTS.md](./AGENTS.md) and design standards in [DESIGN.md](./DESIGN.md).

Quick checklist before every task:
- Read `DESIGN.md`, `src/styles/tokens.css`, `docs/roadmap.md`, `docs/decisions.md`, and the active `docs/plan/mX-*.md`.
- Work one slice at a time and keep persistence isolated in `src/services/storageService.ts`.
- Do not mark any slice complete without passing `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `vibecode check .`, and browser Visual QA (`docs/screens/problems.txt`).
