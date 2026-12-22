<!-- VibeCode Framework Contract -->
# AGENTS.md — PORTOFOLIO

This repository uses **VibeCode**, a **Spec-First, Slice-Based, E2E-Gated** engineering workflow for AI-assisted development.

## 1. Mandatory Context Loading (New Session Start)
Before writing or modifying any code, always read:
1. `DESIGN.md` & `src/styles/tokens.css` — dark interactive design system and `:root` CSS variables.
2. `docs/roadmap.md` — current milestone and active slice.
3. `docs/decisions.md` — locked architectural decisions (do not contradict).
4. `docs/open-questions.md` — if an unresolved blocker affects the task, ask the user first.
5. `docs/plan/<active-milestone>.md` — exact acceptance criteria, slices, schema, and E2E scenarios.

## 2. Standard AI Execution Loop
1. **Plan:** For any new feature/milestone, run `vibecode new-milestone mX-<slug>` to create `docs/plan/mX-<slug>.md` and `tests/e2e/mX-<slug>.e2e-spec.ts`. Fill in Acceptance Criteria, Slices (`Ma`, `Mb`, ...), Schema, and API/UI Scope before coding.
2. **Build One Slice at a Time:** Implement one vertical slice (`Ma` -> `Mb` -> `Mc`) completely before starting the next.
3. **Verify All Gates (`No Gate, No Next Slice`):** A slice or milestone is **NOT done** until all gates pass:
   - `npm run lint` (strict TypeScript + hygiene + design token & asset integrity)
   - `npm run typecheck`
   - `npm run build`
   - `npm run test:e2e` (built SPA smoke + data integrity + service E2E flows; once `M5` Supabase migration is implemented, backend persistence E2E must run against a real Supabase/PostgreSQL test instance with no mocked DB)
   - `vibecode check .` passes with `0` missing files and `0` `[OPEN]` items in `docs/screens/problems.txt`.
4. **Browser Visual QA:** Test UI changes in a real browser across desktop and mobile viewports. Log any UI/layout/console bugs in `docs/screens/problems.txt` as `[OPEN] <route> | <viewport> | <description>` and fix them (`[FIXED]`) before marking the milestone `done`.
5. **Sync Docs:** Update `docs/plan/mX-*.md`, `docs/roadmap.md`, and `docs/decisions.md` immediately after passing gates.

## 3. Non-Negotiable Guardrails
- **No Spec, No Code:** Do not invent sections, routes, data fields, backend tables, or UI flows not specified in `docs/build-spec.md`, `docs/decisions.md`, or `docs/plan/mX-*.md`.
- **Design System Discipline:** Use semantic BEM-style CSS and `:root` tokens from `DESIGN.md` / `src/styles/tokens.css`. Do **not** introduce Tailwind CSS.
- **Persistence Boundary:** Route all contact form, guestbook, likes, and avatar upload persistence through `src/services/storageService.ts` (never call `localStorage` or Supabase directly from UI components).
- **No Mocked DB in M5+ E2E:** Once Supabase PostgreSQL (`M5`) is introduced, E2E tests for database/RLS flows must hit a real Supabase/PostgreSQL test instance.
