import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { sha256 } from '../../common/utils/crypto';
import { EnrollmentRepository } from '../groups/group.repository';
import { StudentRepository } from '../students/student.repository';
import { AttendanceRepository } from './attendance.repository';
import { SessionRepository } from './session.repository';
import { ScanInput } from './attendance.schemas';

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
  await new SessionRepository(tenant).findByIdOrFail(sessionId);
  return new AttendanceRepository(tenant).find({
    filter: { sessionId },
    limit: 100,
    sort: { recordedAt: 1 },
  });
}

export async function listStudentAttendance(tenant: TenantContext, studentId: string) {
  await new StudentRepository(tenant).findByIdOrFail(studentId);
  return new AttendanceRepository(tenant).find({
    filter: { studentId },
    limit: 100,
    sort: { recordedAt: -1 },
  });
}
