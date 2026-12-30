---
name: implement-task
description: Execute exactly one Sentrly plan from docs/tasks/<task>/PLAN.md, with no scope beyond it. Use after a plan exists and before any code is written.
---

# implement-task — Sentrly

Read `docs/tasks/<task>/PLAN.md` first. You implement **that**, nothing else.

## Order of work (do not reorder)

1. **Model** — `src/modules/<module>/<name>.model.ts`: interface, schema, and the indexes from the plan.
   Every centre-owned collection starts its unique indexes with `centreId`.
2. **Repository** — extend `TenantRepository`; never call `Model.find` directly from a service for a
   centre-owned collection. Add only the query methods the task needs.
3. **Schemas** — `zod` schemas for body, params and query. Strip unknown keys (the `validate`
   middleware does this). Money fields: `z.number().int().min(0)`.
4. **Service** — business rules. Throw `AppError` with a stable `code`
   (`NOT_FOUND`, `CONFLICT`, `CONSENT_REQUIRED`, `ALREADY_ENROLLED`, …). Cross-centre access throws
   `AppError.notFound()` — never `forbidden`, because 403 confirms the record exists.
5. **Routes** — `authorize(...roles)` on every route, `validate(...)` on every input,
   `getTenant(req)` for the tenant, `getAuth(req)` for the actor. No handler reads `centreId`
   from the request.
6. **Tests** — the list from the plan, in `tests/integration/<module>.test.ts` and the isolation cases
   in `tests/integration/tenant-isolation.test.ts`.

## Hard rules

- No new dependency without a line in the plan. Free only, no paid service, no card.
- Never log bodies, tokens, phone numbers or parent data.
- Money: integer piastres, no floats, no `isPaid` flag; remaining is derived from payments.
- Every list endpoint is server-paginated (`page`, `limit` max 100) and returns `{ data, meta }`.
- Frontend text is Arabic and RTL; use `margin-inline-start`, not `margin-left`.
- Do not refactor unrelated code. If you find a real bug outside the plan, write it in the task's
  `REVIEW.md` notes as an observation instead of fixing it here.

## Checks before you claim the task is implemented

```bash
cd sentrly-backend && npx tsc --noEmit && npm test
cd sentrly-frontend && npx ng build && npx ng test --watch=false
```

Both must be green. If a test fails, fix the code or the plan - never the assertion, unless the
assertion was wrong about the spec, and then say so in `REVIEW.md`.

## Done when

The diff matches the plan file by file, the commands above pass, and you can point at each test the
plan promised.
