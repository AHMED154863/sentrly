import { Schema, Types, model } from 'mongoose';

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Append-only. There is no update and no delete endpoint for a payment:
 * a mistake is corrected with a recorded refund or reversal, so the
 * financial history is never rewritten.
 */
export interface IPayment {
  centreId: Types.ObjectId;
  studentId: Types.ObjectId;
  feeRecordId: Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  receivedBy: Types.ObjectId;
  reference?: string;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    feeRecordId: { type: Schema.Types.ObjectId, ref: 'FeeRecord', required: true },
    amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reference: { type: String, trim: true },
    paidAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

paymentSchema.index({ centreId: 1, studentId: 1, paidAt: -1 });
paymentSchema.index({ centreId: 1, feeRecordId: 1 });

export const Payment = model<IPayment>('Payment', paymentSchema);
