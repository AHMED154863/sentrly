import { Schema, Types, model } from 'mongoose';

export type StudentStatus = 'active' | 'inactive' | 'archived';

export interface IStudent {
  centreId: Types.ObjectId;
  studentCode: string;
  fullName: string;
  gradeId?: Types.ObjectId;
  parentId?: Types.ObjectId;
  status: StudentStatus;
  qrTokenHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentCode: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    gradeId: { type: Schema.Types.ObjectId, ref: 'Grade' },
    parentId: { type: Schema.Types.ObjectId, ref: 'Parent' },
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active' },
    // Only the hash is stored. The raw QR token is shown once, when the student is created.
    qrTokenHash: { type: String, required: true },
  },
  { timestamps: true },
);

// The unique key includes the centre: ST-1001 may exist in two centres, never twice in one.
studentSchema.index({ centreId: 1, studentCode: 1 }, { unique: true });
studentSchema.index({ centreId: 1, fullName: 1 });
studentSchema.index({ centreId: 1, qrTokenHash: 1 });

export const Student = model<IStudent>('Student', studentSchema);
