import { AppError } from '../../common/errors/app-error';
import { getTeacherScope, teacherOwnsGroup, teacherOwnsStudent } from '../../common/auth/teacher-scope';
import { TenantContext } from '../../common/tenant/tenant-context';
import { sha256 } from '../../common/utils/crypto';
import { logger } from '../../common/utils/logger';
import { EnrollmentRepository } from '../groups/group.repository';
import { ParentRepository } from '../parents/parent.repository';
import { StudentRepository } from '../students/student.repository';
import { createNotification } from '../notifications/notification.service';
import { AttendanceRepository } from './attendance.repository';
import { SessionRepository } from './session.repository';
import { ScanInput } from './attendance.schemas';

/**
 * Reads every matching row in pages of 100 (the repository caps a single page at
 * 100). A group can hold 500 students, so a single page would silently miss rows.
 */
async function fetchAll<T>(
  repository: { find: (options: { filter: Record<string, unknown>; limit: number; skip: number; sort: Record<string, 1 | -1> }) => Promise<T[]> },
  filter: Record<string, unknown>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < 20; page += 1) {
    const batch = await repository.find({ filter, limit: 100, skip: page * 100, sort: { createdAt: 1 } });
    rows.push(...batch);
    if (batch.length < 100) {
      break;
    }
  }
  return rows;
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

/**
 * Records one scan.
 *
 * The scan time is what decides present vs late, and an offline scan keeps its
 * original scannedAt while recordedAt marks when the server actually received it.
 * Duplicate protection is two layers: the unique index (sessionId + studentId) in the
 * database, and the idempotency key, so a retried offline sync cannot create a second row.
 */
export async function scan(tenant: TenantContext, input: ScanInput, userId: string) {
  const sessions = new SessionRepository(tenant);
  const students = new StudentRepository(tenant);
  const enrollments = new EnrollmentRepository(tenant);
  const attendance = new AttendanceRepository(tenant);

  const session = await sessions.findByIdOrFail(input.sessionId);

  // A teacher can only record attendance for sessions of the groups they teach.
  const scanScope = await getTeacherScope(tenant);
  if (scanScope && !teacherOwnsGroup(scanScope, session.groupId)) {
    throw AppError.notFound();
  }

  const student = await students.findByQrTokenHash(sha256(input.qrToken));
  if (!student) {
    throw AppError.notFound('This student card is not recognised in this centre');
  }
  if (student.status !== 'active') {
    throw AppError.conflict('STUDENT_INACTIVE', 'This student account is not active');
  }

  const enrollment = await enrollments.findActive(session.groupId.toString(), student._id.toString());
  if (!enrollment) {
    throw AppError.conflict('STUDENT_NOT_ENROLLED', 'This student is not enrolled in the group of this session');
  }

  const scannedAt = input.scannedAt ?? new Date();
  const lateAfter = session.startsAt.getTime() + session.graceMinutes * 60_000;
  const status = scannedAt.getTime() > lateAfter ? 'late' : 'present';

  const idempotencyKey = input.idempotencyKey ?? `attendance:${session._id.toString()}:${student._id.toString()}`;

  try {
    return await attendance.create({
      studentId: student._id,
      sessionId: session._id,
      status,
      scannedAt,
      recordedAt: new Date(),
      source: input.source,
      idempotencyKey,
      createdBy: userId,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw AppError.conflict('ATTENDANCE_DUPLICATE', 'Attendance for this student in this session is already recorded');
    }
    throw error;
  }
}

export async function listSessionAttendance(tenant: TenantContext, sessionId: string) {
  const session = await new SessionRepository(tenant).findByIdOrFail(sessionId);
  const scope = await getTeacherScope(tenant);
  if (scope && !teacherOwnsGroup(scope, session.groupId)) {
    throw AppError.notFound();
  }
  return new AttendanceRepository(tenant).find({
    filter: { sessionId },
    limit: 100,
    sort: { recordedAt: 1 },
  });
}

export async function listStudentAttendance(tenant: TenantContext, studentId: string) {
  const student = await new StudentRepository(tenant).findByIdOrFail(studentId);
  const scope = await getTeacherScope(tenant);
  if (scope && !teacherOwnsStudent(scope, student._id)) {
    throw AppError.notFound();
  }
  return new AttendanceRepository(tenant).find({
    filter: { studentId },
    limit: 100,
    sort: { recordedAt: -1 },
  });
}

/**
 * Closes a session: everyone enrolled and not scanned is marked absent, and each
 * absent student's guardian gets one email notification.
 *
 * Idempotent by construction: the attendance unique index (centreId, sessionId,
 * studentId) and the notification eventKey both point at the same pair, so closing
 * the session twice adds nothing the second time.
 */
export async function closeSession(tenant: TenantContext, sessionId: string, userId: string) {
  const sessions = new SessionRepository(tenant);
  const session = await sessions.findByIdOrFail(sessionId);

  const closeScope = await getTeacherScope(tenant);
  if (closeScope && !teacherOwnsGroup(closeScope, session.groupId)) {
    throw AppError.notFound();
  }

  if (session.status === 'cancelled') {
    throw AppError.conflict('SESSION_CANCELLED', 'This session was cancelled; attendance cannot be closed on it');
  }
  const enrollments = new EnrollmentRepository(tenant);
  const attendanceRecords = new AttendanceRepository(tenant);
  const students = new StudentRepository(tenant);
  const parents = new ParentRepository(tenant);

  const enrolled = await fetchAll(enrollments, { groupId: session.groupId, status: 'active' });
  const already = await fetchAll(attendanceRecords, { sessionId: session._id });
  const recorded = new Set(already.map((record) => record.studentId.toString()));

  let markedAbsent = 0;
  let notificationsQueued = 0;

  for (const enrollment of enrolled) {
    const studentId = enrollment.studentId.toString();
    if (recorded.has(studentId)) {
      continue;
    }

    try {
      await attendanceRecords.create({
        studentId: enrollment.studentId,
        sessionId: session._id,
        status: 'absent',
        scannedAt: null,
        recordedAt: new Date(),
        source: 'online',
        idempotencyKey: `absence:${session._id.toString()}:${studentId}`,
        createdBy: userId,
      });
      markedAbsent += 1;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        continue;
      }
      throw error;
    }

    // A missing guardian, or a failed notification, must never fail the close.
    try {
      const student = await students.findById(studentId);
      if (!student?.parentId) {
        continue;
      }
      const parent = await parents.findById(student.parentId.toString());
      if (!parent?.email) {
        continue;
      }
      const result = await createNotification(
        tenant,
        {
          type: 'absence',
          channel: 'email',
          studentId,
          recipient: parent.email,
          subject: `غياب ${student.fullName}`,
          body: `تم تسجيل غياب ${student.fullName} عن حصة اليوم. للاستفسار تواصل مع المركز.`,
          eventKey: `absence:${session._id.toString()}:${studentId}`,
        },
        userId,
      );
      if (result.created) {
        notificationsQueued += 1;
      }
    } catch (error) {
      logger.warn('absence_notification_failed', {
        sessionId: session.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  await sessions.updateById(session.id, { status: 'completed' });
  return { session: await sessions.findById(session.id), markedAbsent, notificationsQueued };
}
