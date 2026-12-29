import { Schema, Types, model } from 'mongoose';

export interface GroupSlot {
  day: number; // 0 = Sunday .. 6 = Saturday
  startTime: string; // "16:00"
  endTime: string; // "18:00"
}

export interface IGroup {
  centreId: Types.ObjectId;
  name: string;
  subjectId?: Types.ObjectId;
  gradeId?: Types.ObjectId;
  teacherId?: Types.ObjectId;
  capacity: number;
  schedule: GroupSlot[];
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const groupSchema = new Schema<IGroup>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true, trim: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject' },
    gradeId: { type: Schema.Types.ObjectId, ref: 'Grade' },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher' },
    capacity: { type: Number, default: 30, min: 1 },
    schedule: [
      {
        _id: false,
        day: { type: Number, min: 0, max: 6, required: true },
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
      },
    ],
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true },
);

groupSchema.index({ centreId: 1, subjectId: 1 });

export const Group = model<IGroup>('Group', groupSchema);
