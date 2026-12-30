import { PipelineStage } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { logger } from '../../common/utils/logger';
import { createNotification } from '../notifications/notification.service';
import { ParentRepository } from '../parents/parent.repository';
import { StudentRepository } from '../students/student.repository';
import { CreateFeeInput, CreatePaymentInput, ListQuery } from './finance.schemas';
import { FeeRecordRepository, PaymentRepository } from './finance.repository';

const BALANCE_LOOKUP: PipelineStage[] = [
  {
    $lookup: {
      from: 'payments',
      let: { feeId: '$_id', feeCentreId: '$centreId' },
      pipeline: [
        {
          $match: {
            $expr: { $and: [{ $eq: ['$feeRecordId', '$$feeId'] }, { $eq: ['$centreId', '$$feeCentreId'] }] },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ],
      as: 'paymentTotals',
    },
  },
  { $addFields: { totalPaid: { $ifNull: [{ $first: '$paymentTotals.total' }, 0] } } },
  { $addFields: { remaining: { $subtract: ['$netAmountDue', '$totalPaid'] } } },
  { $project: { paymentTotals: 0 } },
];

export async function createFee(tenant: TenantContext, input: CreateFeeInput) {
  const students = new StudentRepository(tenant);
  const student = await students.findById(input.studentId);
  if (!student) {
    throw AppError.notFound('Student not found');
  }
  if (input.discount > input.amountDue) {
    throw AppError.badRequest('The discount cannot be larger than the amount due');
  }

  return new FeeRecordRepository(tenant).create({
    studentId: input.studentId,
    period: input.period,
    amountDue: input.amountDue,
    discount: input.discount,
    netAmountDue: input.amountDue - input.discount,
    dueDate: input.dueDate,
    note: input.note,
  });
}

export async function listFees(tenant: TenantContext, query: ListQuery) {
  const repository = new FeeRecordRepository(tenant);
  const match: Record<string, unknown> = {};
  if (query.studentId) match.studentId = query.studentId;
  if (query.period) match.period = query.period;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.aggregate([{ $match: match }, { $sort: { createdAt: -1 } }, { $skip: skip }, { $limit: query.limit }, ...BALANCE_LOOKUP]),
    repository.count(match),
  ]);

  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function getFee(tenant: TenantContext, id: string) {
  const repository = new FeeRecordRepository(tenant);
  const fee = await repository.findByIdOrFail(id);
  const rows = await repository.aggregate([
    { $match: { _id: fee._id } },
    ...BALANCE_LOOKUP,
  ]);
  return rows[0];
}

/**
 * A payment is appended, never edited. The remaining balance is always
 * derived: netAmountDue - sum(payments), which is why no isPaid flag exists.
 */
export async function createPayment(tenant: TenantContext, input: CreatePaymentInput, userId: string) {
  const fees = new FeeRecordRepository(tenant);
  const payments = new PaymentRepository(tenant);

  const fee = await fees.findByIdOrFail(input.feeRecordId);
  const [{ totalPaid = 0 } = { totalPaid: 0 }] = await payments.aggregate<{ totalPaid: number }>([
    { $match: { feeRecordId: fee._id } },
    { $group: { _id: null, totalPaid: { $sum: '$amount' } } },
  ]);

  const remaining = fee.netAmountDue - totalPaid;
  if (remaining <= 0) {
    throw AppError.conflict('FEE_ALREADY_PAID', 'This fee record is already fully paid');
  }
  if (input.amount > remaining) {
    throw AppError.conflict('PAYMENT_EXCEEDS_REMAINING', `The remaining balance is ${remaining} piastres`, {
      remaining,
    });
  }

  const payment = await payments.create({
    studentId: fee.studentId,
    feeRecordId: fee._id,
    amount: input.amount,
    method: input.method,
    receivedBy: userId,
    reference: input.reference,
    paidAt: input.paidAt ?? new Date(),
  });

  // The payment is already recorded; a notification problem must not undo it.
  const paymentId = (payment as unknown as { _id: unknown })._id?.toString() ?? '';
  await notifyPaymentReceived(tenant, paymentId, fee.studentId.toString(), input.amount, userId);

  return payment;
}

async function notifyPaymentReceived(
  tenant: TenantContext,
  paymentId: string,
  studentId: string,
  amount: number,
  userId: string,
): Promise<void> {
  try {
    const student = await new StudentRepository(tenant).findById(studentId);
    if (!student?.parentId) {
      return;
    }
    const parent = await new ParentRepository(tenant).findById(student.parentId.toString());
    if (!parent?.email) {
      return;
    }
    await createNotification(
      tenant,
      {
        type: 'payment_received',
        channel: 'email',
        studentId,
        recipient: parent.email,
        subject: 'تأكيد استلام الدفعة',
        body: `تم استلام دفعة بقيمة ${amount / 100} جنيه. شكرًا لكم.`,
        eventKey: `payment_received:${paymentId}`,
      },
      userId,
    );
  } catch (error) {
    logger.warn('payment_notification_failed', {
      paymentId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function listPayments(tenant: TenantContext, query: ListQuery) {
  const repository = new PaymentRepository(tenant);
  const filter: Record<string, unknown> = {};
  if (query.studentId) filter.studentId = query.studentId;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    repository.find({ filter, limit: query.limit, skip, sort: { paidAt: -1 } }),
    repository.count(filter),
  ]);

  return { items, total, page: query.page, limit: query.limit, pages: Math.ceil(total / query.limit) };
}

export async function financeSummary(tenant: TenantContext) {
  const fees = new FeeRecordRepository(tenant);
  const payments = new PaymentRepository(tenant);

  const [dueRows, paidRows] = await Promise.all([
    fees.aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: '$netAmountDue' } } }]),
    payments.aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
  ]);

  const totalDue = dueRows[0]?.total ?? 0;
  const totalCollected = paidRows[0]?.total ?? 0;

  return { currency: 'EGP', unit: 'piastres', totalDue, totalCollected, outstanding: totalDue - totalCollected };
}
