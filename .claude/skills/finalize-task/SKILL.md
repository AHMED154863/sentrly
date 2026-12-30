---
name: finalize-task
description: Close a Sentrly task - update docs and README, record what changed, and leave the repo with green tests. Use after the review findings are fixed.
---

# finalize-task — Sentrly

The task is not finished when the code works. It is finished when the next person (or the owner in an
interview) can see what changed and why, and the repo is green.

## Steps

1. **Fix the blocking review items.** Re-run the review list; a task cannot close with a blocking item.
2. **Run everything, from a clean state:**
   ```bash
   cd sentrly-backend && npx tsc --noEmit && npm test
   cd sentrly-frontend && npx ng build && npx ng test --watch=false
   ```
   If the change touches the queue or the seed, also run `npm run seed` against a throwaway database.
3. **Update the docs that are now wrong or incomplete:**
   - `docs/API.md` — every new or changed endpoint, with roles and the error codes it can return.
   - `README.md` (root) — endpoints list, commands, and the "what is missing" section.
   - The matching `docs/EXPLAIN-*.md` — one short section in Arabic explaining the decision behind the
     change, written so he can say it out loud in an interview.
4. **Write `docs/tasks/<task>/FINALIZE.md`** with:
   - what was built, in 5 lines or fewer;
   - the files added or changed (grouped, not a full list);
   - the tests added, with the count that now passes;
   - what was deliberately left out, and the next task it implies;
   - the commands that prove it is green, with the actual result of the last run.
5. **Commit** with a message that names the task and the outcome, not the file names.

## Rules

- Never mark a task done with a skipped test, a `test.skip`, or a commented-out assertion.
- Never leave a TODO in the code without a line in `FINALIZE.md` naming it.
- Never claim a check you did not run. If Docker or a deploy was not run, say "not run" in FINALIZE.
