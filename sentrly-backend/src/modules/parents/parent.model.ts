import { Schema, Types, model } from 'mongoose';

export const PARENT_RELATIONS = ['father', 'mother', 'guardian'] as const;
export type ParentRelation = (typeof PARENT_RELATIONS)[number];

export interface IParent {
  centreId: Types.ObjectId;
  fullName: string;
  phone?: string;
  email?: string;
  relation: ParentRelation;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const parentSchema = new Schema<IParent>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    relation: { type: String, enum: PARENT_RELATIONS, required: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

parentSchema.index({ centreId: 1, fullName: 1 });
// One phone number identifies one guardian inside a centre; the same number may
// exist in another centre, because the unique key starts with centreId.
parentSchema.index(
  { centreId: 1, phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string' } } },
);

export const Parent = model<IParent>('Parent', parentSchema);
