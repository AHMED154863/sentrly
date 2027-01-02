# إغلاق المهمة 003 — حضور الابن ومستحقاته

## اللي اتبني

- `GET /me/children/:id/attendance`: آخر 30 سطر حضور مع تاريخ الحصة، وملخّص على كل التاريخ
  (حاضر/متأخر/غايب/الإجمالي).
- `GET /me/children/:id/finance`: المطلوب والمدفوع والمتبقي بالقرش، مع قائمة الرسوم وآخر المدفوعات،
  و`inCredit` لما يكون في رصيد لصالح ولي الأمر.
- شاشة `/children/:id` في الواجهة: ملخّص حضور، جدول حصص، ملخّص فلوس، جدول رسوم، جدول مدفوعات — ولينك
  «التفاصيل» من جدول أبنائي.
- الـ seed بقى بيسجل حضور لكل طالب بحالة مختلفة.

## الملفات

**جديد:** `src/modules/children/children.service.ts`، `tests/integration/parent-child-detail.test.ts`،
`docs/tasks/003-child-detail/`، `features/children/child-detail.{ts,html,scss,spec.ts}`،
`sentrly-backend/child-detail-check.js`.
**معدّل:** `src/modules/children/children.routes.ts`، `scripts/seed.ts`، `features/children/children.{ts,html,routes.ts}`،
`core/api.ts`، `core/models.ts`، `docs/API.md`، `docs/EXPLAIN-STAGE3-AR.md`.

## الاختبارات

- **Backend: 109 اختبار ناجح** في 12 ملف (كانوا 102). الجديد 7 في `parent-child-detail.test.ts`: ترتيب
  الحضور، الملخّص على كل التاريخ، 404 لابن حد تاني، جمع الرسوم والمدفوعات بالقرش، الرصيد السالب، 404 لمركز
  تاني، و403 للأدوار الإدارية.
- **Frontend: 36 اختبار ناجح** في 19 ملف. البناء نضيف.
- **تجربة متصفح:** الجدول في `REVIEW.md`، وكل الأرقام طابقت المتوقع.

## اللي اتأجل

- ترقيم صفحات لتاريخ الحضور الكامل.
- عرض وقت الحصة لما يبقى في أكتر من حصة في نفس اليوم.
- إيصال PDF للمدفوعات، وإشعارات جوه شاشة ولي الأمر.
