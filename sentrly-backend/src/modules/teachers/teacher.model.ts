import { Schema, Types, model } from 'mongoose';

export interface ITeacher {
  centreId: Types.ObjectId;
  name: string;
  phone?: string;
  subjectIds: Types.ObjectId[];
  userId?: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const teacherSchema = new Schema<ITeacher>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    subjectIds: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

teacherSchema.index({ centreId: 1, name: 1 });

export const Teacher = model<ITeacher>('Teacher', teacherSchema);
