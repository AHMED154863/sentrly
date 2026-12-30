# إغلاق المهمة 001 — أولياء الأمور والإشعارات التلقائية

## اللي اتبني

- Module أولياء أمور كامل (إنشاء، قراءة، تعديل، قائمة) مربوط بالمركز، ورقم التليفون فريد داخل المركز.
- الطالب بيتقرأ له `parentId` ويتحقق إنه تابع لنفس المركز.
- `POST /attendance/session/:id/close`: بيقفل الحصة، بيسجل غياب لكل مسجل ما اتمسحش، وبيبعت إيميل غياب
  لولي الأمر اللي عنده إيميل — مرة واحدة لكل طالب وحصة.
- تسجيل الدفعة بيبعت تأكيد لولي الأمر، وفشل الإشعار ما بيفشّلش الدفعة.

## الملفات

**جديد:** `src/modules/parents/` (model, repository, schemas, service, routes)،
`tests/integration/parents.test.ts`، ومجلد `docs/tasks/001-parents-and-absence/`.
**معدّل:** `src/app.ts`، `students/student.service.ts`، `attendance/attendance.service.ts` + routes،
`finance/finance.service.ts`، `tests/integration/tenant-isolation.test.ts`، `docs/API.md`،
`docs/EXPLAIN-STAGE2-AR.md`، `README.md`.

## الاختبارات

**68 اختبار ناجح** (كانوا 56): ٩ جديدة في `parents.test.ts` و٣ في `tenant-isolation.test.ts`.
منهم: قفل الحصة مرتين ما بيكررش الغياب ولا الإشعار، ولي أمر من غير إيميل ما بيكسرش القفل،
إشعار الدفع واحد لكل دفعة، المساعد ممنوع، والحصة الملغية مرفوضة.

## اللي اتأجل

- شاشة أولياء الأمور في Angular → المهمة 002.
- إشعار «استحقاق دفع» بموعد → محتاج Scheduler، مهمة مستقلة.
- تحويل موافقة الإشعارات لتكون مربوطة بولي الأمر بدل الطالب → ترحيل بيانات، مؤجل بقرار مكتوب.

## إثبات إنه أخضر (آخر تشغيل)

```
cd sentrly-backend && npx tsc --noEmit        → نظيف
cd sentrly-backend && npm test                → 8 suites, 68 tests, كلهم ناجحين
cd sentrly-frontend && npx ng build           → نجح (الواجهة ما اتلمستش في المهمة دي)
```
Docker وdeploy **لم يتم تشغيلهم** في المهمة دي، ومسجلين كـ not run.
