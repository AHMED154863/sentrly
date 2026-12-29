import { Schema, Types, model } from 'mongoose';

export interface IGrade {
  centreId: Types.ObjectId;
  name: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const gradeSchema = new Schema<IGrade>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

gradeSchema.index({ centreId: 1, name: 1 }, { unique: true });

export const Grade = model<IGrade>('Grade', gradeSchema);
