/**
 * Load test for the QR attendance endpoint (the spec asks for a p95, not an average).
 *
 * It creates its own students, one group session, and then scans every student
 * concurrently, measuring each request. Run it against a local server with a
 * throwaway database - it writes real data.
 *
 *   BASE_URL=http://localhost:4000/api/v1 EMAIL=owner@nile.test PASSWORD=Passw0rd!123 \
 *   STUDENTS=300 CONCURRENCY=10 npm run load-test
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:4000/api/v1';
const EMAIL = process.env.EMAIL ?? 'owner@nile.test';
const PASSWORD = process.env.PASSWORD ?? 'Passw0rd!123';
const STUDENT_COUNT = Number(process.env.STUDENTS ?? 300);
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 10);

interface Sample {
  ms: number;
  status: number;
  code?: string;
}

let token = '';

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index];
}

async function main() {
  const loginResponse = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const login = (await loginResponse.json()) as { data?: { accessToken?: string }; error?: unknown };
  if (!login.data?.accessToken) {
    throw new Error(`Login failed: ${JSON.stringify(login.error)}`);
  }
  token = login.data.accessToken;

  // A dedicated group: the seeded one has a real capacity, and a full group would
  // reject the enrolments long before the scan loop starts.
  const created = (await (
    await call('/groups', {
      method: 'POST',
      body: JSON.stringify({ name: `Load Test ${Date.now()}`, capacity: STUDENT_COUNT + 20, schedule: [] }),
    })
  ).json()) as { data?: { _id?: string } };
  const groupId = created.data?._id;
  if (!groupId) throw new Error('Could not create the load-test group');

  console.log(`creating ${STUDENT_COUNT} students…`);
  const tokens: string[] = [];
  for (let index = 0; index < STUDENT_COUNT; index += 1) {
    const created = (await (
      await call('/students', {
        method: 'POST',
        body: JSON.stringify({ studentCode: `LOAD-${Date.now()}-${index}`, fullName: `Load Student ${index}` }),
      })
    ).json()) as { data?: { qrToken?: string } };
    if (created.data?.qrToken) {
      tokens.push(created.data.qrToken);
      await call(`/groups/${groupId}/enrollments`, {
        method: 'POST',
        body: JSON.stringify({ studentId: (created.data as unknown as { _id: string })._id }),
      });
    }
  }

  const startsAt = new Date();
  const session = (await (
    await call(`/groups/${groupId}/sessions`, {
      method: 'POST',
      body: JSON.stringify({
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000).toISOString(),
      }),
    })
  ).json()) as { data?: { _id?: string } };
  const sessionId = session.data?._id;
  if (!sessionId) throw new Error('Could not create the session');

  console.log(`scanning ${tokens.length} students, concurrency ${CONCURRENCY}…`);
  const samples: Sample[] = [];
  let cursor = 0;
  const startedAll = Date.now();

  const worker = async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= tokens.length) return;
      const started = performance.now();
      const response = await call('/attendance/scan', {
        method: 'POST',
        body: JSON.stringify({ sessionId, qrToken: tokens[index] }),
      });
      const body = (await response.clone().json().catch(() => ({}))) as { error?: { code?: string } };
      samples.push({ ms: performance.now() - started, status: response.status, code: body.error?.code });
      await response.arrayBuffer();
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const totalMs = Date.now() - startedAll;

  const latencies = samples.map((sample) => sample.ms);
  const failures = samples.filter((sample) => sample.status >= 400);
  const byCode = failures.reduce<Record<string, number>>((acc, sample) => {
    const key = sample.code ?? String(sample.status);
    return { ...acc, [key]: (acc[key] ?? 0) + 1 };
  }, {});

  console.log('\n=== نتيجة اختبار الضغط ===');
  console.log(`الطلاب: ${tokens.length} | التوازي: ${CONCURRENCY}`);
  console.log(`الزمن الكلي: ${(totalMs / 1000).toFixed(2)} ثانية | ${(samples.length / (totalMs / 1000)).toFixed(1)} طلب/ثانية`);
  console.log(`p50: ${percentile(latencies, 50).toFixed(0)}ms | p95: ${percentile(latencies, 95).toFixed(0)}ms | p99: ${percentile(latencies, 99).toFixed(0)}ms`);
  console.log(`ناجح: ${samples.length - failures.length} | فشل: ${failures.length}`);
  if (failures.length) console.log('تفصيل الأخطاء:', byCode);
}

main().catch((error) => {
  console.error('load test failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
