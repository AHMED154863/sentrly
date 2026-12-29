import { Schema, Types, model } from 'mongoose';

export interface IEnrollment {
  centreId: Types.ObjectId;
  groupId: Types.ObjectId;
  studentId: Types.ObjectId;
  status: 'active' | 'removed';
  enrolledAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const enrollmentSchema = new Schema<IEnrollment>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    status: { type: String, enum: ['active', 'removed'], default: 'active' },
    enrolledAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

enrollmentSchema.index({ centreId: 1, groupId: 1, studentId: 1 }, { unique: true });

export const Enrollment = model<IEnrollment>('Enrollment', enrollmentSchema);
