---
name: code-review-task
description: Review a Sentrly diff against the spec and this codebase's rules - tenant isolation first, then validation, error shapes, piastres, secrets, and test coverage. Use before finalizing any task.
---

# code-review-task — Sentrly

Review the diff of the current task. Be specific: file, line, what is wrong, what it should be.
Write the result to `docs/tasks/<task>/REVIEW.md` with two lists: **لازم يتصلح** (blocking) and
**ملاحظات** (non-blocking).

## Review in this order — stop at the first category that fails

### 1. عزل المراكز (blocking, always)

- Any handler, service or repository reading `centreId` from `req.body`, `req.query`, `req.params`
  or a header → blocking. It must come from `req.tenant`.
- Any centre-owned collection queried through `Model.find/findOne/updateOne/deleteOne` instead of a
  `TenantRepository` → blocking.
- Any aggregation that does not start with the tenant `$match` (use `repository.aggregate`) → blocking.
- Any cross-centre miss returning 403 instead of 404 → blocking.
- Any `populate` that can reach a document in another centre → blocking.
- Is the new module covered in `tests/integration/tenant-isolation.test.ts`? Read, update, delete,
  and list-scoping. Missing → blocking.

### 2. الصلاحيات

- Every new route has `authorize(...)` with the roles from the spec's permission table.
- No permission is enforced only in the Angular UI.
- Tests exist for at least one allowed role and one refused role on the new surface.

### 3. المدخلات وأشكال الأخطاء

- Every body, param and query is validated with zod; unknown keys are dropped.
- Errors are `AppError` with a stable `code`, and the central handler renders
  `{ error: { code, message, details? } }`. No `res.status(500).json(...)` written by hand.
- Validation failures are 400, duplicates 409, missing/cross-tenant 404, auth 401, role 403.

### 4. الفلوس

- All amounts are integers in piastres; `Number.isInteger` is enforced at the schema level.
- No `isPaid`; the balance is `netAmountDue - sum(payments)`.
- No endpoint edits or deletes a payment.

### 5. الأسرار والخصوصية

- No secret, token, connection string or password in the diff, in `.env.example`, or in a test fixture
  that could be mistaken for a real one.
- No phone number, parent name or child data in logs.
- SMS and WhatsApp still require an active consent row.

### 6. شكل مكوّنات Angular (blocking)

- أي مكوّن فيه `template:` أو `styles:` جوه ملف `.ts` → blocking. المكوّن لازم يكون **أربع ملفات**:
  `<name>.ts` + `<name>.html` + `<name>.scss` + `<name>.spec.ts`، والـ decorator بيشاور عليهم بـ
  `templateUrl` و`styleUrls`. ده الشكل اللي Angular بيولّده وده المطلوب في المشروع.
- أي مكوّن من غير `<name>.spec.ts` → blocking، حتى لو الاختبار بسيط (`should be defined`).
- الـ HTML مالوش ستايلات inline (`style="..."`) غير لازمة، والستايل في `.scss` بتاع المكوّن أو
  `styles.scss` العام.

### 7. الاختبارات والاتساق

- The tests the plan promised exist and assert the behaviour, not the status code alone.
- Arabic strings in the API messages, Arabic + RTL in the UI.
- `npx tsc --noEmit`, `npm test`, `ng build`, `ng test` all green.

## Output

For each finding: `file:line — المشكلة — الإصلاح المقترح — الخطورة (blocking/note)`.
If the diff is clean, say so and list what you checked, so the record shows the review happened.
