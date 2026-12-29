import { Schema, Types, model } from 'mongoose';

export interface ISubject {
  centreId: Types.ObjectId;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

subjectSchema.index({ centreId: 1, name: 1 }, { unique: true });

export const Subject = model<ISubject>('Subject', subjectSchema);
