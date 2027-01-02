import { HydratedDocument } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { AttendanceRepository } from '../attendance/attendance.repository';
import { SessionRepository } from '../attendance/session.repository';
import { FeeRecordRepository, PaymentRepository } from '../finance/finance.repository';
import { IParent } from '../parents/parent.model';
import { ParentRepository } from '../parents/parent.repository';
import { IStudent } from '../students/student.model';
import { StudentRepository } from '../students/student.repository';

export type ParentDoc = HydratedDocument<IParent>;
export type StudentDoc = HydratedDocument<IStudent>;

export interface ChildScope {
  parent: ParentDoc | null;
  student: StudentDoc | null;
}

/**
 * Resolves "my child" from the signed-in user, never from the request body.
 *
 * The user id comes from the verified token, the parent record is looked up inside
 * that user's own centre, and a student is only reachable when its parentId is that
 * record. Anything else is a 404, the same answer a missing record gets, so the
 * endpoint cannot be used to probe which students exist.
 */
export async function childScope(
  tenant: TenantContext,
  userId: string,
  childId?: string,
): Promise<ChildScope> {
  const parent = await new ParentRepository(tenant).findOne({ userId });
  if (!parent) {
    // A parent login with no guardian record yet: an empty list, not an error.
    if (!childId) {
      return { parent: null, student: null };
    }
    throw AppError.notFound();
  }

  if (!childId) {
    return { parent, student: null };
  }

  const student = await new StudentRepository(tenant).findById(childId);
  if (!student || student.parentId?.toString() !== parent._id.toString()) {
    throw AppError.notFound();
  }

  return { parent, student };
}

export async function childAttendance(tenant: TenantContext, student: StudentDoc, limit = 30) {
  const attendance = new AttendanceRepository(tenant);
  const sessions = new SessionRepository(tenant);

  const rows = await attendance.find({
    filter: { studentId: student._id },
    limit,
    sort: { recordedAt: -1 },
  });

  // One extra read for the whole page instead of one per row.
  const sessionIds = [...new Set(rows.map((row) => row.sessionId.toString()))];
  const sessionRows = sessionIds.length
    ? await sessions.find({ filter: { _id: { $in: sessionIds } }, limit: sessionIds.length })
    : [];
  const startsAt = new Map(sessionRows.map((session) => [session._id.toString(), session.startsAt]));

  const counts = await Promise.all(
    (['present', 'late', 'absent'] as const).map((status) =>
      attendance.count({ studentId: student._id, status }),
    ),
  );

  return {
    summary: {
      present: counts[0],
      late: counts[1],
      absent: counts[2],
      total: counts[0] + counts[1] + counts[2],
    },
    rows: rows.map((row) => ({
      id: row._id,
      status: row.status,
      recordedAt: row.recordedAt,
      source: row.source,
      sessionStartsAt: startsAt.get(row.sessionId.toString()) ?? null,
    })),
  };
}

export async function childFinance(tenant: TenantContext, student: StudentDoc) {
  const fees = new FeeRecordRepository(tenant);
  const payments = new PaymentRepository(tenant);

  const [feeRows, paymentRows, dueTotals, paidTotals] = await Promise.all([
    fees.find({ filter: { studentId: student._id }, limit: 24, sort: { dueDate: -1 } }),
    payments.find({ filter: { studentId: student._id }, limit: 20, sort: { paidAt: -1 } }),
    fees.aggregate<{ total: number }>([
      { $match: { studentId: student._id } },
      { $group: { _id: null, total: { $sum: '$netAmountDue' } } },
    ]),
    payments.aggregate<{ total: number }>([
      { $match: { studentId: student._id } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  const totalDue = dueTotals[0]?.total ?? 0;
  const totalPaid = paidTotals[0]?.total ?? 0;

  // Every amount is integer piastres. A negative remainder means the guardian is
  // in credit (paid ahead), and the field says so instead of hiding it.
  const remaining = totalDue - totalPaid;

  return {
    summary: { totalDue, totalPaid, remaining, inCredit: remaining < 0 },
    fees: feeRows.map((fee) => ({
      id: fee._id,
      period: fee.period,
      netAmountDue: fee.netAmountDue,
      dueDate: fee.dueDate,
    })),
    payments: paymentRows.map((payment) => ({
      id: payment._id,
      amount: payment.amount,
      method: payment.method,
      paidAt: payment.paidAt,
      reference: payment.reference ?? null,
    })),
  };
}
