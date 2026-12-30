---
name: plan-task
description: Write the plan for one Sentrly task before any code exists - files, data shapes, tests, and what the task will not do. Use when starting a new task, a new module, or a change that touches more than one file.
---

# plan-task — Sentrly

You are planning **one task** in the Sentrly repo (`sentrly-backend/` Express + TypeScript + MongoDB,
`sentrly-frontend/` Angular 22 RTL Arabic). The spec is the authority: PRD, SRS, architecture, API list,
business rules, indexes, testing strategy. If the request contradicts the spec, say so in the plan and
ask, do not silently pick one.

## Before writing a word

Read, in this order, and only what the task needs:

1. `docs/EXPLAIN-AR.md` (tenant context, repository layer, refresh tokens, isolation tests).
2. The module you are changing: `sentrly-backend/src/modules/<module>/` — model, repository, service, routes, schemas.
3. `sentrly-backend/src/common/tenant/tenant-repository.ts` and `tenant-context.ts`.
4. The existing tests for that module in `sentrly-backend/tests/`.
5. The spec section for this feature (he pasted it; it is summarised in `docs/API.md` and the PRD).

## Write the plan to `docs/tasks/<nnn>-<slug>/PLAN.md`

Short enough to read in two minutes. Exactly these sections:

- **الهدف** — one paragraph: what becomes true when this task is done, in user terms.
- **نطاق** — the endpoints, modules and files it will touch (real paths). Every Angular component the
  task adds is listed as **four files** (`.ts`, `.html`, `.scss`, `.spec.ts`) with `templateUrl` and
  `styleUrls`. A plan that names a component as one `.ts` file with an inline template is incomplete.
- **أشكال البيانات** — the Mongo documents and the request/response bodies, with types. Money is
  `number` in **piastres** (integer). Never `isPaid`; balances are derived.
- **قواعد لازم تتنفذ** — which of the project rules apply here, named explicitly:
  tenant scoping (centreId from the authenticated user only, never from body/query/params),
  RBAC (which roles, checked in the backend), piastres, soft delete, Arabic-first messages,
  consent before SMS/WhatsApp, idempotency key for anything that can be retried.
- **الاختبارات** — the tests this task adds, named one per line, with the assertion that matters.
  Every module carries isolation tests; say which cross-centre case you will add.
- **خارج النطاق** — what this task deliberately does **not** do, and why. This section is mandatory.
- **المخاطر** — what could break, and the check that would catch it.

## Rules for the plan itself

- No code in the plan beyond type shapes and the shape of a request body.
- Components: four files each, always. No inline `template:` or `styles:` in the plan, and no
  component without a spec file.
- Every file you name must exist or be created by this task; do not name files "for later".
- If the task needs a decision that only the owner can make (money, a new dependency, a schema
  migration), write it as an open question at the end and stop before implementing.
- Estimate the diff: number of files and roughly how many lines. If it is more than ~400 lines,
  propose splitting it into two tasks.

## Done when

`PLAN.md` exists, the scope is closed, and every test in it names the behaviour it proves.
