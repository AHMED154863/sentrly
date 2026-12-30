# المهمة 001 — أولياء الأمور والإشعارات التلقائية

## الهدف

ولي الأمر يبقى سجل في المركز ومربوط بالطالب، وأول ما الحصة تتقفل أو دفعة تتسجل، الإشعار يوصل لولي
الأمر أوتوماتيك من غير ما حد يفتح شاشة ويكتبه بإيده. ده اللي بيحوّل نظام الإشعارات من «شاشة بتعرض
رسايل» لنظام فعلاً بيشتغل لوحده.

## نطاق

**Backend:**

- جديد: `src/modules/parents/parent.model.ts`, `parent.repository.ts`, `parent.schemas.ts`,
  `parent.service.ts`, `parent.routes.ts`
- تعديل: `src/modules/students/student.service.ts` (التحقق من `parentId` داخل نفس المركز)
- تعديل: `src/modules/attendance/attendance.service.ts` + `attendance.routes.ts` (قفل الحصة وتسجيل الغياب)
- تعديل: `src/modules/finance/finance.service.ts` (إشعار تأكيد الدفع)
- تعديل: `src/app.ts` (تركيب راوتر أولياء الأمور)

**Tests:** `tests/integration/parents.test.ts` (جديد)، وإضافة حالات في `tests/integration/tenant-isolation.test.ts`.

**الواجهة:** لا شيء في هذه المهمة. الشاشة في مهمة تانية.

## أشكال البيانات

```ts
interface Parent {
  centreId: ObjectId;
  fullName: string;
  phone?: string;            // فريد داخل المركز
  email?: string;
  relation: 'father' | 'mother' | 'guardian';
  notes?: string;
}

// POST /parents
{ fullName: string; phone?: string; email?: string; relation: 'father'|'mother'|'guardian'; notes?: string }

// POST /attendance/session/:id/close
// لا يوجد body. الرد: { markedAbsent: number, notificationsQueued: number }

// PATCH /students/:id يقبل parentId (ObjectId داخل نفس المركز)
```

قاعدة الفلوس هنا: لا شيء. الرسوم تفضل بالقرش زي ما هي، والإشعار بيتبعت بمبلغ مقروء بس في نص الرسالة.

## قواعد لازم تتنفذ

- **عزل:** `ParentRepository` بيورث `TenantRepository`. `parentId` جاي من الـ body بيتحقق منه
  بـ `findById` داخل المركز، ولو تابع لمركز تاني → **404** مش 403.
- **الصلاحيات:** `/parents` قراءة لـ owner/admin/accountant، كتابة لـ owner/admin.
  قفل الحصة لـ owner/admin/teacher (المساعد بيسجل حضور بس).
- **الموافقة:** إشعار الغياب رايح **email**، فمش محتاج موافقة SMS/WhatsApp. لو المركز حب يبعت SMS
  لازم موافقة مسجلة زي ما هي.
- **Idempotency:** `eventKey` للإشعار = `absence:<sessionId>:<studentId>` و `payment_received:<paymentId>`،
  والفهرس الفريد على (centreId, sessionId, studentId) بيمنع تكرار سطر الحضور.
- **الفشل ما يكسرش العملية:** لو الإشعار فشل، قفل الحصة وتسجيل الدفعة لازم ينجحوا. الإشعار بيتعمل
  في `try/catch` ومش بيرفع خطأ للعميل.

## الاختبارات

`parents.test.ts`:

1. إنشاء ولي أمر وربطه بطالب، وقراءته.
2. قراءة ولي أمر من مركز تاني → 404.
3. ربط طالب بولي أمر من مركز تاني → 404، والطالب ما يتعملش.
4. قفل حصة فيها 3 طلاب، واحد منهم حاضر → الغائبين اتنين، وإشعارين اتبعتوا لأولياء أمورهم.
5. قفل نفس الحصة تاني → مفيش سطور حضور جديدة ومفيش إشعارات جديدة (نفس الأرقام).
6. ولي أمر من غير إيميل → الغياب بيتسجل، ومفيش إشعار، والطلب بينجح.
7. تسجيل دفعة → إشعار `payment_received` واحد، ولو سجلت نفس الدفعة مرتين الحدث مش بيتكرر.
8. المساعد يحاول يقفل حصة → 403.

`tenant-isolation.test.ts`: إضافة قراءة/تعديل ولي أمر من مركز تاني → 404، وقائمة أولياء الأمور scoped.

## خارج النطاق

- شاشة أولياء الأمور في Angular (المهمة التالية).
- إعادة بناء جدول الموافقات ليكون مربوط بولي الأمر بدل الطالب: الموافقة الحالية لكل طالب ولكل قناة،
  وهي أشد مش أرخص، فتغييرها ترحيل بيانات مش مستحق دلوقتي.
- إشعار الغياب SMS/WhatsApp: البنية موجودة، بس التفعيل الافتراضي email لحد ما يتم التأكد من الموافقات.
- إشعار «استحقاق دفع» تلقائي بالتاريخ: محتاج Scheduler، مش في نطاق المهمة.

## المخاطر

- **قفل الحصة مرتين في نفس اللحظة:** الفهرس الفريد بيمنع التكرار، والـ E11000 بيتلقط ويتخطى السطر.
- **إشعار يتعمل قبل ما الدفعة تتسجل:** الترتيب في الكود: الدفعة الأول، وبعدها الإشعار.
- **دائرة imports:** `finance` و`attendance` بيستخدموا خدمة الإشعارات، والخدمة مش بتستوردهم. آمن.
