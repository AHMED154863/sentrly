import { Schema, Types, model } from 'mongoose';

/**
 * What a student owes for one period. All amounts are integer piastres
 * (1 EGP = 100 piastres). Money is never a floating point number.
 */
export interface IFeeRecord {
  centreId: Types.ObjectId;
  studentId: Types.ObjectId;
  period: string; // "2026-12"
  amountDue: number;
  discount: number;
  netAmountDue: number;
  dueDate: Date;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const feeRecordSchema = new Schema<IFeeRecord>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    amountDue: { type: Number, required: true, min: 0, validate: Number.isInteger },
    discount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    netAmountDue: { type: Number, required: true, min: 0, validate: Number.isInteger },
    dueDate: { type: Date, required: true },
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

feeRecordSchema.index({ centreId: 1, studentId: 1, period: 1 }, { unique: true });

export const FeeRecord = model<IFeeRecord>('FeeRecord', feeRecordSchema);
