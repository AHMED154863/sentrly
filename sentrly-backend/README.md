# Sentrly — Backend (المرحلة الأولى: الأساس + عزل المراكز)

ده الـ Backend بتاع سنترلي، مبني على الـ Blueprint اللي كتبته: **Express + TypeScript + MongoDB (Mongoose)، Modular Monolith، Shared DB + Shared Collections، JWT + Refresh Tokens، RBAC، Jest + Supertest**.

المرحلة دي فيها بالظبط:

- هيكل المشروع والـ config والـ error handling.
- Auth كامل: access token قصير + refresh token بيتغير كل مرة.
- المستخدمين والأدوار، وكل دور بيتحقق منه في السيرفر مش في الواجهة.
- **Tenant Middleware + Repository Layer** بيجبروا `centreId` إنه يجي من المستخدم المسجل بس.
- مركزين تجريبيين ببيانات منفصلة (`npm run seed`).
- **اختبارات عزل** بين المركزين: قراءة، تعديل، حذف، مجموعات، حضور، مدفوعات، ومحاولة تمرير `centreId` في الـ body.

**المرحلة الثانية (مضافة):** المعلمين، نظام إشعارات كامل (Queue + Worker + Retry + Idempotency + سجل محاولات + موافقة ولي الأمر)، والدليل العام مع بحث جغرافي.

مش موجود لسه: Angular، الـ Offline، وخريطة Leaflet في الواجهة.

---

## 1. المتطلبات

- **Node.js 20** أو أحدث (اتأكد بـ `node -v`).
- **MongoDB** — أي واحد من التلاتة:
  - Docker: `docker compose up -d` (أسهل واحد).
  - MongoDB Community مثبت على جهازك.
  - MongoDB Atlas بحساب **M0 المجاني** — من غير كارت.

الاختبارات نفسها **مش محتاجة MongoDB خالص**: بتشغّل نسخة في الذاكرة أول مرة بتنزّل ملف mongod حوالي 80 ميجا، بعد كده بتشتغل أوفلاين.

---

## 2. التشغيل خطوة خطوة

افتح Terminal جوه فولدر `sentrly-backend` ونفّذ بالترتيب:

```bash
# 1) المكتبات
npm install

# 2) MongoDB (لو هتستخدم Docker، وإلا سيبها وشغّل اللي عندك)
docker compose up -d

# 3) ملف الإعدادات
cp .env.example .env
```

افتح `.env` وولّد سرّين عشوائيين (شغّل الأمر ده مرتين وحط كل ناتج في متغير):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```env
MONGO_URI=mongodb://127.0.0.1:27017/sentrly
JWT_ACCESS_SECRET=<الناتج الأول>
JWT_REFRESH_SECRET=<الناتج التاني>
```

```bash
# 4) البيانات التجريبية (مركزين)
npm run seed

# 5) التشغيل
npm run dev
```

لو ظهر `server_started` يبقى شغال. جرّب:

```bash
curl http://localhost:4000/health
```

### تسجيل الدخول

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@nile.test","password":"Passw0rd!123"}'
```

هيرجعلك `accessToken` و`refreshToken`. استخدم الـ access في أي طلب:

```bash
curl http://localhost:4000/api/v1/students \
  -H "Authorization: Bearer <accessToken>"
```

### حسابات السيد اللي بيعملها `npm run seed`

| المركز | الإيميل | الباسورد |
|---|---|---|
| مركز النيل (`nile`) | `owner@nile.test` | `Passw0rd!123` |
| مركز النيل | `admin@nile.test` / `accountant@nile.test` / `teacher@nile.test` / `assistant@nile.test` | نفس الباسورد |
| مركز الأندلس (`andalus`) | `owner@andalus.test` … `assistant@andalus.test` | نفس الباسورد |

كل مركز له 3 طلاب ومجموعة وحصة ورسوم. الأكواد `ST-1001` مكررة في المركزين عن قصد، وده مسموح لأن الـ unique index جواه `centreId`.

---

## 3. الاختبارات

```bash
npm test                 # كل الاختبارات
npm run test:isolation   # اختبارات العزل بس
npm run typecheck        # TypeScript من غير build
```

المتوقع: **40 اختبار ناجح**. أهمهم في `tests/integration/tenant-isolation.test.ts`.

---

## 4. الأوامر

| الأمر | بيعمل إيه |
|---|---|
| `npm run dev` | تشغيل مع إعادة تحميل تلقائي |
| `npm run build` | تحويل TypeScript إلى `dist/` |
| `npm start` | تشغيل النسخة المبنية |
| `npm run seed` | مركزين تجريبيين + مستخدمين + بيانات |
| `npm test` | Jest + Supertest على MongoDB في الذاكرة |
| `npm run typecheck` | فحص الأنواع |

---

## 5. الـ Endpoints في المرحلة دي

| Method | Endpoint | مين يقدر |
|---|---|---|
| POST | `/api/v1/auth/login` | الكل |
| POST | `/api/v1/auth/refresh` | الكل |
| POST | `/api/v1/auth/logout` | الكل |
| GET | `/api/v1/auth/me` | أي مستخدم مسجل |
| GET/POST | `/api/v1/students` | عرض: owner/admin/teacher/accountant/assistant — إضافة: owner/admin |
| GET/PATCH/DELETE | `/api/v1/students/:id` | عرض للكل، تعديل وحذف owner/admin |
| GET/POST | `/api/v1/groups` | عرض: owner/admin/teacher/accountant — إنشاء: owner/admin |
| GET/PATCH | `/api/v1/groups/:id` | عرض للكل، تعديل owner/admin |
| GET/POST | `/api/v1/groups/:id/enrollments` | عرض owner/admin/teacher، تسجيل owner/admin |
| POST | `/api/v1/groups/:id/sessions` | owner/admin/teacher |
| POST | `/api/v1/attendance/scan` | owner/admin/assistant/teacher |
| GET | `/api/v1/attendance/session/:id` و `/attendance/student/:id` | نفس الأدوار |
| GET/POST | `/api/v1/fees` | owner/admin/accountant |
| GET | `/api/v1/fees/:id` | owner/admin/accountant |
| GET/POST | `/api/v1/payments` | owner/admin/accountant |
| GET | `/api/v1/finance/summary` | owner/admin/accountant |
| GET/POST | `/api/v1/users` | owner/admin |
| GET/POST | `/api/v1/teachers` و `/teachers/:id` | عرض owner/admin/accountant، إضافة وتعديل owner/admin |
| GET | `/api/v1/notifications` و `/notifications/stats` | owner/admin/accountant |
| POST | `/api/v1/notifications` | owner/admin/accountant (SMS/WhatsApp محتاج موافقة) |
| GET | `/api/v1/notifications/:id` | مع سجل المحاولات |
| POST | `/api/v1/notifications/:id/retry` | owner/admin/accountant |
| POST/DELETE | `/api/v1/notifications/consents` | owner/admin |
| GET | `/api/v1/public/centres` | **مفتوح** — مراكز منشورة بس، بحث بالمسافة والمادة |
| GET | `/api/v1/public/centres/:id` | **مفتوح** |
| GET/PATCH | `/api/v1/centres/me` | عرض للكل، تعديل owner/admin |

شكل الرد الناجح: `{ "data": ..., "meta": {...} }`. شكل الخطأ: `{ "error": { "code": "...", "message": "..." } }`.

---

## 6. شكل المشروع

```
src/
├── config/            env.ts (تحقق من المتغيرات) + database.ts
├── common/
│   ├── auth/          roles.ts
│   ├── errors/        AppError + error handler مركزي
│   ├── http/          helpers لقراءة الـ auth والـ tenant
│   ├── middleware/    authenticate, requireTenant, authorize, validate, requestLogger
│   ├── tenant/        tenant-context.ts + tenant-repository.ts  ← قلب العزل
│   └── utils/         jwt, password, crypto, logger, asyncHandler
├── modules/
│   ├── auth/          login, refresh, logout, me
│   ├── centres/ users/ grades/ subjects/
│   ├── students/      CRUD + soft delete
│   ├── groups/        مجموعات + تسجيل الطلاب
│   ├── attendance/    الحصص + مسح الـ QR
│   └── finance/       الرسوم + المدفوعات + الملخص
├── app.ts             تركيب الـ routes
└── server.ts          تشغيل السيرفر
tests/
├── integration/       auth, students, attendance, finance, tenant-isolation
├── security/          rbac
└── helpers/           factories + DB helpers
scripts/seed.ts
```

---

## 7. حاجات متعمدة في التصميم (وهي اللي هتتكلم عنها)

- **`centreId` مش بيتقري من الـ request خالص.** بيتبني من الـ JWT، ولو العميل بعت `centreId` في الـ body بيتجاهله ويستخدم بتاعه.
- **محاولة قراءة بيانات مركز تاني بترجع 404 مش 403**، لأن 403 معناها "الملف موجود بس مش مسموح لك"، وده بيسرّب معلومة.
- **الفلوس كلها أعداد صحيحة بالقرش** (`60000` = 600 جنيه). مفيش float، ومفيش `isPaid` — المتبقي بيتحسب `netAmountDue - sum(payments)`.
- **المدفوعات append-only**: مفيش endpoint بيعدل أو يمسح دفعة، التصحيح بيبقى Refund/Reversal مسجل.
- **كلمة المرور بـ bcrypt**، والـ refresh token بيتخزن **hash** بس، والـ QR token كذلك.
- **الحذف soft**: الطالب بيتحول `archived`، تاريخه بيفضل موجود.
- **تعطيل الحساب بيسري فورًا**، لأن كل request بتقرأ المستخدم من الداتابيز مش بتثق في الـ token لوحده.

الشرح الكامل للأربع قرارات (لو محتاجه للإنترفيو) في `docs/EXPLAIN-AR.md`، وشرح المرحلة الثانية (الإشعارات والدليل العام) في `docs/EXPLAIN-STAGE2-AR.md`.

## 8. الإشعارات: Redis والطابور

- `QUEUE_DRIVER=inline` (الافتراضي): نفس الـ Worker بيشتغل جوه العملية، من غير Redis. مناسب للتطوير والاختبارات.
- `QUEUE_DRIVER=bullmq` + `REDIS_URL`: الطابور الحقيقي (BullMQ + Redis) زي ما الوثيقة كاتبة. Redis مجاني من Upstash أو محلي بـ `docker run -p 6379:6379 redis:7`.

الـ Worker بيبدأ تلقائيًا مع `npm run dev`. سجل الإشعارات في `/api/v1/notifications`، والإحصائيات في `/notifications/stats`.
