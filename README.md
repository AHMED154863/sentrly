# سنترلي — Sentrly

منصة إدارة مراكز الدروس الخصوصية في مصر. مستودع واحد فيه الـ Backend والـ Frontend والوثائق.

```
sentrly/
├── sentrly-backend/     Express + TypeScript + MongoDB
├── sentrly-frontend/    Angular (عربي RTL)
├── docs/                الوثائق وشرح القرارات
└── docker-compose.yml   تشغيل كل حاجة محليًا
```

## المتطلبات

- Node.js 20 أو أحدث
- MongoDB (محلي أو Atlas M0 المجاني) — الاختبارات مش محتاجاه
- Redis (اختياري للتطوير، مطلوب للطابور في الإنتاج) — Upstash المجاني أو محلي

## التشغيل المحلي

### 1) الـ Backend

```bash
cd sentrly-backend
npm install
cp .env.example .env
```

ولّد سرّين وحطهم في `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

شغّل MongoDB (أو `docker compose up -d mongo` من جذر المستودع)، بعدها:

```bash
npm run seed     # مركزين تجريبيين بكل بياناتهم
npm run dev      # http://localhost:4000
npm test         # ٥٦ اختبار، منهم ٢٠ لعزل المراكز
```

### 2) الـ Frontend

```bash
cd sentrly-frontend
npm install
npm start        # http://localhost:4200
npm test         # اختبارات منطق المزامنة الأوفلاين
npm run build    # نسخة الإنتاج
```

### 3) كل حاجة بـ Docker

```bash
# من جذر المستودع، وبعد ما تحط السرّين في .env
docker compose up -d --build
# الـ API على 4000 والواجهة على 8080
```

## حسابات التجربة (بعد `npm run seed`)

| المركز | البريد | كلمة المرور |
|---|---|---|
| مركز النيل | `owner@nile.test` | `Passw0rd!123` |
| مركز النيل | `admin@nile.test` / `accountant@nile.test` / `teacher@nile.test` / `assistant@nile.test` | نفس كلمة المرور |
| مركز الأندلس | `owner@andalus.test` … `assistant@andalus.test` | نفس كلمة المرور |

كل مركز له طلابه ومجموعاته وحصصه ورسومه وإشعاراته، ولا يرى بيانات المركز الآخر. أكواد الطلاب `ST-1001` مكررة بين المركزين عن قصد، ومسموحة لأن كل فهرس فريد بيبدأ بـ `centreId`.

## الشاشات

- **لوحة المركز** — الطلاب، المستحق، المحصّل، المتأخرات، حالة الإشعارات.
- **الطلاب** — بحث، إضافة، أرشفة، وإصدار كود QR (يظهر مرة واحدة).
- **الحضور** — مسح بكاميرا الموبايل أو إدخال الكود، تخزين أوفلاين في IndexedDB، ومزامنة لما الاتصال يرجع.
- **الحسابات** — الرسوم، المتبقي لكل طالب، تسجيل دفعة جزئية.
- **الإشعارات** — سجل كامل بحالة كل رسالة، عدد المحاولات، سبب الفشل، وإعادة إرسال.
- **دليل المراكز** — صفحة عامة بخريطة Leaflet، بحث بالموقع، والمسافة.

## أوامر مفيدة

| الأمر | المكان | بيعمل إيه |
|---|---|---|
| `npm run dev` | backend | تشغيل مع إعادة تحميل |
| `npm run seed` | backend | بيانات مركزين تجريبيين |
| `npm test` | backend | Jest + Supertest على MongoDB في الذاكرة |
| `npm run test:isolation` | backend | اختبارات العزل بس |
| `npm run load-test` | backend | اختبار ضغط على `/attendance/scan` مع p95 |
| `npm start` / `npm run build` | frontend | تشغيل / بناء الإنتاج |

## النشر (كله مجاني، من غير كارت)

1. **قاعدة البيانات:** MongoDB Atlas بحساب M0 مجاني → خد الـ connection string وحطه في `MONGO_URI`.
2. **Redis:** Upstash Redis free tier → حط الـ `REDIS_URL` وخلي `QUEUE_DRIVER=bullmq`.
3. **الـ API:** Render free web service من مجلد `sentrly-backend`، والأوامر: build `npm ci && npm run build`، start `npm start`.
4. **الواجهة:** Vercel أو Render static من مجلد `sentrly-frontend`، وبعد النشر عدّل `src/environments/environment.ts` على رابط الـ API.
5. **CORS:** حط رابط الواجهة في `CORS_ORIGIN` على السيرفر.

## طريقة الشغل (مهارات الـ AI)

الريبو فيه أربع مهارات في `.claude/skills/` بتخلي أي مساعد (Claude Code أو Cursor) يمشي على خطوات:
`plan-task` ← `implement-task` ← `code-review-task` ← `finalize-task`. الشرح بالعربي في
`docs/AI-WORKFLOW-AR.md`، ومثال حقيقي على مهمة كاملة في `docs/tasks/001-parents-and-absence/`.

## الوثائق

- `docs/EXPLAIN-AR.md` — الأساس: سياق المركز، طبقة الـ Repository، الـ Refresh Token، واختبارات العزل.
- `docs/EXPLAIN-STAGE2-AR.md` — الإشعارات والطابور والموافقات، والدليل الجغرافي.
- `docs/EXPLAIN-STAGE3-AR.md` — الواجهة العربية والحضور الأوفلاين.
- `docs/PERFORMANCE.md` — نتيجة اختبار الضغط.
- `docs/API.md` — كل الـ endpoints.
- `docs/AI-WORKFLOW-AR.md` — طريقة الشغل بأربع مهارات.
- `docs/tasks/` — خطة ومراجعة وإغلاق كل مهمة.

## اللي لسه ناقص

- فيديو الديمو (٣ دقايق) — شغل صاحبه.
- الحضور الأوفلاين متغطي باختبارات منطقية، لكن تجربته على موبايل حقيقي بشبكة مقطوعة لسه محتاجة تجربة يدوية.
- شاشة أولياء الأمور في الواجهة (المهمة 002).
- Outbox Loop لإعادة إدخال الإشعارات المعلقة لو Redis وقع: موصوف في الوثائق وغير منفذ.
