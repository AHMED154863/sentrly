/**
 * Development seed: two separate centres with their own users, students,
 * groups, sessions and fees. Safe to run repeatedly: it clears only the
 * demo centres it creates (matched by slug).
 *
 *   npm run seed
 */
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { logger } from '../src/common/utils/logger';
import { hashPassword } from '../src/common/utils/password';
import { randomToken, sha256 } from '../src/common/utils/crypto';
import { Centre } from '../src/modules/centres/centre.model';
import { User } from '../src/modules/users/user.model';
import { Grade } from '../src/modules/grades/grade.model';
import { Subject } from '../src/modules/subjects/subject.model';
import { Student } from '../src/modules/students/student.model';
import { Group } from '../src/modules/groups/group.model';
import { Enrollment } from '../src/modules/groups/enrollment.model';
import { Session } from '../src/modules/attendance/session.model';
import { Attendance } from '../src/modules/attendance/attendance.model';
import { FeeRecord } from '../src/modules/finance/fee-record.model';
import { Payment } from '../src/modules/finance/payment.model';
import { RefreshToken } from '../src/modules/auth/refresh-token.model';
import { Teacher } from '../src/modules/teachers/teacher.model';
import { Parent } from '../src/modules/parents/parent.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { NotificationAttempt } from '../src/modules/notifications/notification-attempt.model';
import { NotificationConsent } from '../src/modules/notifications/notification-consent.model';
import type { Role } from '../src/common/auth/roles';

const DEMO_PASSWORD = 'Passw0rd!123';

const CENTRES = [
  {
    name: 'مركز النيل',
    slug: 'nile',
    address: 'المهندسين، الجيزة',
    phone: '01000000001',
    isPublished: true,
    location: { type: 'Point' as const, coordinates: [31.2001, 30.0131] as [number, number] },
  },
  {
    name: 'مركز الأندلس',
    slug: 'andalus',
    address: 'مدينة نصر، القاهرة',
    phone: '01000000002',
    isPublished: false,
    location: { type: 'Point' as const, coordinates: [31.3406, 30.0608] as [number, number] },
  },
];

async function clearDemoData(slug: string) {
  const centre = await Centre.findOne({ slug });
  if (!centre) return;
  const centreId = centre._id;
  await Promise.all([
    Attendance.deleteMany({ centreId }),
    Session.deleteMany({ centreId }),
    Enrollment.deleteMany({ centreId }),
    Group.deleteMany({ centreId }),
    FeeRecord.deleteMany({ centreId }),
    Payment.deleteMany({ centreId }),
    Student.deleteMany({ centreId }),
    Grade.deleteMany({ centreId }),
    Subject.deleteMany({ centreId }),
    Teacher.deleteMany({ centreId }),
    Parent.deleteMany({ centreId }),
    Notification.deleteMany({ centreId }),
    NotificationAttempt.deleteMany({ centreId }),
    NotificationConsent.deleteMany({ centreId }),
    User.deleteMany({ centreId }),
  ]);
  await Centre.deleteOne({ _id: centreId });
}

async function seedCentre(index: number) {
  const definition = CENTRES[index];
  await clearDemoData(definition.slug);

  const centre = await Centre.create(definition);
  const centreId = centre._id;

  const grade = await Grade.create({ centreId, name: 'الصف الأول الثانوي', order: 1 });
  const subject = await Subject.create({ centreId, name: 'رياضيات' });

  const staff: Array<{ role: Role; name: string; email: string }> = [
    { role: 'parent', name: `ولي أمر - ${definition.name}`, email: `parent@${definition.slug}.test` },
    { role: 'centre_owner', name: `مالك ${definition.name}`, email: `owner@${definition.slug}.test` },
    { role: 'centre_admin', name: `مدير ${definition.name}`, email: `admin@${definition.slug}.test` },
    { role: 'accountant', name: `محاسب ${definition.name}`, email: `accountant@${definition.slug}.test` },
    { role: 'teacher', name: `معلم ${definition.name}`, email: `teacher@${definition.slug}.test` },
    { role: 'assistant', name: `مساعد ${definition.name}`, email: `assistant@${definition.slug}.test` },
  ];

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const users = await User.create(
    staff.map((member) => ({ ...member, centreId, passwordHash, isActive: true })),
  );
  const owner = users[0];
  const parentUser = users.find((user) => user.role === 'parent');

  const group = await Group.create({
    centreId,
    name: 'مجموعة الرياضيات - السبت',
    subjectId: subject._id,
    gradeId: grade._id,
    capacity: 30,
    schedule: [{ day: 6, startTime: '16:00', endTime: '18:00' }],
    status: 'active',
  });

  const teacherUser = users.find((user) => user.role === 'teacher');
  const teachers = await Teacher.create([
    {
      centreId,
      name: `أ. محمود عبد الله - ${definition.name}`,
      subjectIds: [subject._id],
      // The demo teacher account is linked to the first teacher record, so the
      // teacher-scoped view has something to show.
      userId: teacherUser?._id,
      isActive: true,
    },
    { centreId, name: `أ. سارة حسن - ${definition.name}`, subjectIds: [subject._id], isActive: true },
  ]);
  await Group.updateOne({ _id: group._id }, { $set: { teacherId: teachers[0]._id } });

  const parentRecord = await Parent.create({
    centreId,
    fullName: `ولي أمر ${definition.name}`,
    relation: 'father',
    phone: `0100000${index + 1}000`,
    email: `guardian@${definition.slug}.test`,
    // The parent login sees exactly one child: the one linked to this record.
    userId: parentUser?._id,
  });

  const startsAt = new Date(Date.now() - 30 * 60 * 1000);
  const session = await Session.create({
    centreId,
    groupId: group._id,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
    graceMinutes: 10,
    status: 'scheduled',
  });

  const students = [];
  for (let i = 1; i <= 3; i += 1) {
    const qrToken = randomToken(24);
    const student = await Student.create({
      centreId,
      studentCode: `ST-100${i}`,
      fullName: `طالب ${i} - ${definition.name}`,
      gradeId: grade._id,
      status: 'active',
      qrTokenHash: sha256(qrToken),
      ...(i === 1 ? { parentId: parentRecord._id } : {}),
    });
    students.push(student);
    await Enrollment.create({ centreId, groupId: group._id, studentId: student._id, status: 'active' });

    const fee = await FeeRecord.create({
      centreId,
      studentId: student._id,
      period: '2026-12',
      amountDue: 60000,
      discount: i === 1 ? 10000 : 0,
      netAmountDue: i === 1 ? 50000 : 60000,
      dueDate: new Date('2026-12-05T00:00:00Z'),
    });

    if (i === 1) {
      await Payment.create({
        centreId,
        studentId: student._id,
        feeRecordId: fee._id,
        amount: 20000,
        method: 'cash',
        receivedBy: owner._id,
        paidAt: new Date(),
      });
    }
  }

  // One row per student with a different status, so every screen that shows
  // attendance has something real to show, including the parent's own child.
  const statuses = ['present', 'late', 'absent'] as const;
  await Attendance.create(
    students.map((student, position) => ({
      centreId,
      studentId: student._id,
      sessionId: session._id,
      status: statuses[position],
      scannedAt: statuses[position] === 'absent' ? null : startsAt,
      recordedAt: new Date(),
      source: 'online',
      idempotencyKey: `attendance:${session._id.toString()}:${student._id.toString()}`,
      createdBy: owner._id,
    })),
  );

  // Demo notification log: one delivered, one waiting, one failed with its attempts.
  await NotificationConsent.create([
    { centreId, studentId: students[0]._id, channel: 'sms', grantedAt: new Date(), grantedBy: 'demo-seed' },
    { centreId, studentId: students[0]._id, channel: 'whatsapp', grantedAt: new Date(), grantedBy: 'demo-seed' },
  ]);

  const delivered = await Notification.create({
    centreId,
    eventKey: `demo-payment-received-${definition.slug}`,
    type: 'payment_received',
    channel: 'email',
    status: 'sent',
    studentId: students[0]._id,
    recipient: `parent1@${definition.slug}.test`,
    subject: 'تأكيد استلام الدفعة',
    body: 'تم استلام دفعة بقيمة 200 جنيه. شكرًا لكم.',
    attempts: 1,
    maxAttempts: 5,
    sentAt: new Date(),
  });
  await NotificationAttempt.create({
    centreId,
    notificationId: delivered._id,
    attemptNumber: 1,
    provider: 'mock-email',
    outcome: 'sent',
    startedAt: new Date(),
    finishedAt: new Date(),
  });

  await Notification.create({
    centreId,
    eventKey: `demo-payment-due-${definition.slug}`,
    type: 'payment_due',
    channel: 'sms',
    status: 'pending',
    studentId: students[1]._id,
    recipient: '01000000003',
    body: 'تذكير: رسوم شهر ديسمبر مستحقة.',
    attempts: 0,
    maxAttempts: 5,
  });

  const failed = await Notification.create({
    centreId,
    eventKey: `demo-exam-result-${definition.slug}`,
    type: 'exam_result',
    channel: 'whatsapp',
    status: 'failed',
    studentId: students[2]._id,
    recipient: '01000000004',
    body: 'نتيجة امتحان الشهر متاحة الآن.',
    attempts: 5,
    maxAttempts: 5,
    lastError: 'provider_rejected_message',
  });
  await NotificationAttempt.create({
    centreId,
    notificationId: failed._id,
    attemptNumber: 5,
    provider: 'mock-whatsapp',
    outcome: 'failed',
    error: 'provider_rejected_message',
    startedAt: new Date(),
    finishedAt: new Date(),
  });

  return { centre, users, students, group, session, teachers, qrTokens: students.length };
}

async function main() {
  await connectDatabase();
  logger.info('seed_started');

  for (let index = 0; index < CENTRES.length; index += 1) {
    const result = await seedCentre(index);
    logger.info('centre_seeded', {
      centre: result.centre.name,
      centreId: result.centre._id.toString(),
      users: result.users.map((user) => `${user.email} (${user.role})`),
      students: result.students.length,
    });
  }

  // Old demo sessions would otherwise point at users that no longer exist.
  await RefreshToken.deleteMany({});

  console.log('\n=== بيانات الدخول التجريبية ===');
  for (const definition of CENTRES) {
    console.log(`\n${definition.name} (slug: ${definition.slug})`);
    console.log(`  owner@${definition.slug}.test / ${DEMO_PASSWORD}`);
    console.log(`  admin@${definition.slug}.test / ${DEMO_PASSWORD}`);
    console.log(`  accountant@${definition.slug}.test / ${DEMO_PASSWORD}`);
    console.log(`  teacher@${definition.slug}.test / ${DEMO_PASSWORD}`);
    console.log(`  assistant@${definition.slug}.test / ${DEMO_PASSWORD}`);
    console.log(`  parent@${definition.slug}.test / ${DEMO_PASSWORD}  (يرى أبناءه فقط)`);
  }
  console.log('\nكل مركز له طلابه ومجموعاته وحصصه ورسومه، ولا يرى بيانات المركز الآخر.\n');

  await disconnectDatabase();
}

main().catch((error) => {
  logger.error('seed_failed', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
});
