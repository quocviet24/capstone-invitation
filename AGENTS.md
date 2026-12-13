# Capstone invitation

- Preserve the Canva source files. Publish only Vite's `dist/`, never the Canva exports, development previews, guest data or local QA artifacts.
- Start with `IMPLEMENTATION_PLAN.md` and `QA_REPORT.md` when resuming work.
- Keep the three guest sections in their Canva order and reuse the guest components in admin preview.
- Keep event defaults in `src/domain.ts` and guest authorization in Firebase Rules.
- Run `npm run build`, `npm run lint` and the applicable tests before reporting changes.
- Use only Firebase Emulator data for tests. A production deployment requires the owner's configuration and authorization.
