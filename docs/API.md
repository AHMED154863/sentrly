# Sentrly API — المرحلة الأولى

Base URL: `http://localhost:4000/api/v1`

كل الردود الناجحة: `{ "data": ..., "meta": {...} }` — وكل الأخطاء: `{ "error": { "code": "...", "message": "...", "details": ... } }`.

كل الـ endpoints ما عدا `/auth/login` و`/auth/refresh` و`/auth/logout` محتاجة `Authorization: Bearer <accessToken>`، وكل اللي تحت `/api/v1` ما عدا الـ auth محتاج مستخدم تابع لمركز.

## Auth

```
POST /auth/login      { email, password }  -> { accessToken, refreshToken, user }
POST /auth/refresh    { refreshToken }     -> { accessToken, refreshToken, user }
POST /auth/logout     { refreshToken }     -> { revoked: true }
GET  /auth/me                              -> user
```

## Students

```
GET    /students?page=1&limit=20&search=أحمد&status=active
POST   /students          { studentCode, fullName, gradeId?, parentId? }  -> student + qrToken (مرة واحدة)
GET    /students/:id
PATCH  /students/:id      { fullName?, studentCode?, status? }
DELETE /students/:id      -> status = archived
```

## Groups

```
GET   /groups?page=1&limit=20&status=active
POST  /groups             { name, subjectId?, gradeId?, teacherId?, capacity?, schedule[] }
GET   /groups/:id
PATCH /groups/:id
GET   /groups/:id/enrollments
POST  /groups/:id/enrollments   { studentId }
POST  /groups/:id/sessions      { startsAt, endsAt, graceMinutes? }
```

## Attendance

```
POST /attendance/scan              { sessionId, qrToken, scannedAt?, idempotencyKey?, source? }
POST /attendance/session/:id/close -> { markedAbsent, notificationsQueued }
                                      بيقفل الحصة ويسجل الغياب ويبعت إيميل لولي الأمر
GET  /attendance/session/:sessionId
GET  /attendance/student/:studentId
```

## Finance (كل المبالغ بالقرش)

```
GET  /fees?page=1&limit=20&studentId=&period=2026-12     -> كل بند مع totalPaid و remaining
POST /fees        { studentId, period, amountDue, discount?, dueDate, note? }
GET  /fees/:id                                            -> netAmountDue, totalPaid, remaining
POST /payments    { feeRecordId, amount, method, reference?, paidAt? }
GET  /payments?page=1&limit=20&studentId=
GET  /finance/summary                                     -> totalDue, totalCollected, outstanding
```

## Teachers

```
GET   /teachers?page=1&limit=20&search=
POST  /teachers        { name, phone?, subjectIds[], userId? }
GET   /teachers/:id
PATCH /teachers/:id    { name?, phone?, subjectIds?, isActive? }
```

## Parents

```
GET   /parents?page=1&limit=20&search=
POST  /parents        { fullName, phone?, email?, relation: father|mother|guardian, notes? }
GET   /parents/:id
PATCH /parents/:id
```

`relation` إلزامي، و`phone` فريد داخل المركز. الطالب بيتربط بـ `parentId` في `POST/PATCH /students`،
وولي أمر من مركز تاني بيرجع 404.

`Parent.userId` (اختياري) بيربط سجل ولي الأمر بحساب دخول، وده اللي بيخلي ولي الأمر يشوف أبنائه:

```
GET /me/children        -> [{ id, fullName, studentCode, status }]   لولي الأمر بس
GET /me/children/:id    -> نفس الشكل لطالب واحد، 404 لو مش تابع له
```

المسار مفيهوش id لولي الأمر: السيرفر بيروح من المستخدم المسجل لسجله، فمفيش حاجة في الطلب توسّع النتيجة.
حساب ولي أمر من غير سجل مربوط بيرجع قائمة فاضية (حالة إعداد، مش خطأ).

```
GET /me/children/:id/attendance  -> { summary: { present, late, absent, total },
                                      rows: [{ id, status, recordedAt, source, sessionStartsAt }] }
GET /me/children/:id/finance     -> { summary: { totalDue, totalPaid, remaining, inCredit },
                                      fees: [{ id, period, netAmountDue, dueDate }],
                                      payments: [{ id, amount, method, paidAt, reference }] }
```

الملخّص بيتحسب على كل تاريخ الطالب مش على الصفحة المرجعة (30 سطر حضور، 24 رسمة، 20 دفعة).
كل المبالغ بالقرش، والرصيد السالب معناه `inCredit: true` (دفع أكتر من المطلوب).

## Notifications

```
GET  /notifications?page=1&limit=20&status=&channel=&type=&studentId=
POST /notifications   { type, channel, studentId?, recipient, subject?, body, eventKey?, scheduledFor?, payload? }
GET  /notifications/:id          -> الإشعار + سجل المحاولات
POST /notifications/:id/retry    -> إعادة إرسال (409 ALREADY_SENT لو اتبعت خلاص)
GET  /notifications/stats        -> byStatus و byChannel
POST /notifications/outbox/repair -> { scanned, requeued, exhausted, skipped }
                                    إصلاح يدوي للإشعارات المعلقة، لمكز المستخدم بس
GET  /notifications/consents     -> الموافقات النشطة (studentId, channel, grantedAt)
POST /notifications/consents     { studentId, channel, note? }
DELETE /notifications/consents/:studentId/:channel
```

`channel`: `email` | `sms` | `whatsapp`. الـ SMS والواتساب بيترفضوا بـ `CONSENT_REQUIRED` من غير موافقة مسجلة.

## Public directory (بدون تسجيل دخول)

```
GET /public/centres?page=1&limit=20&lat=&lng=&radius=5000&subjectId=&gradeId=
GET /public/centres/:id
```

بيرجع المراكز المنشورة بس، والمسافة بالأمتار لما تبعت `lat` و`lng`، ومن غير أرقام تليفونات.

## Users و Centre

```
GET  /users                -> مستخدمو المركز
POST /users   { name, email, password, role }
GET  /centres/me
PATCH /centres/me { name?, phone?, address?, isPublished? }
```

## أكواد الأخطاء

| Code | الحالة | معناها |
|---|---|---|
| `MISSING_TOKEN` / `INVALID_TOKEN` / `TOKEN_EXPIRED` | 401 | التوكن ناقص أو غلط أو منتهي |
| `INVALID_CREDENTIALS` | 401 | إيميل أو باسورد غلط |
| `REFRESH_TOKEN_REUSED` / `REFRESH_TOKEN_EXPIRED` | 401 | الجلسة اتلغت، سجّل دخول تاني |
| `FORBIDDEN` | 403 | الدور مش مسموح |
| `ACCOUNT_DISABLED` | 403 | الحساب متعطل |
| `TENANT_CONTEXT_REQUIRED` | 403 | المستخدم مش تابع لمركز |
| `NOT_FOUND` | 404 | مش موجود **أو تابع لمركز تاني** |
| `DUPLICATE_KEY` | 409 | تكرار داخل نفس المركز |
| `ATTENDANCE_DUPLICATE` | 409 | حضور مسجل بالفعل |
| `STUDENT_NOT_ENROLLED` | 409 | الطالب مش في مجموعة الحصة |
| `PAYMENT_EXCEEDS_REMAINING` | 409 | الدفعة أكبر من المتبقي |
| `VALIDATION_ERROR` | 400 | بيانات غلط |
