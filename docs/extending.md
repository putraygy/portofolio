# Extending PORTOFOLIO — Adding a New Feature or Milestone

Follow this exact sequence for every new feature or content milestone:

1. **Specify:** Update `docs/build-spec.md` (and `DESIGN.md` if adding tokens/visual patterns) and lock any new technical choices in `docs/decisions.md`.
2. **Plan:** Run `vibecode new-milestone mX-<slug>` to generate `docs/plan/mX-<slug>.md` and `tests/e2e/mX-<slug>.e2e-spec.ts`.
3. **Slice:** Break the milestone into small vertical slices (`Ma`, `Mb`, `Mc`).
4. **Build 1 Slice:** Data/Service (`src/data/*`, `src/services/storageService.ts`) -> Component/Section/Page -> Styles (BEM + `:root` tokens) -> E2E Test.
5. **Verify Gate:** Pass `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, and `vibecode check .`.
6. **Visual QA:** Verify in a real browser; log any UI bugs in `docs/screens/problems.txt` and resolve them (`[FIXED]`) before marking the slice/milestone `done`.
