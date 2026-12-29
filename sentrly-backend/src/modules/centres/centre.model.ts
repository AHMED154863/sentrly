import { Schema, Types, model } from 'mongoose';

export interface ICentre {
  name: string;
  slug: string;
  phone?: string;
  address?: string;
  isPublished: boolean;
  location?: { type: 'Point'; coordinates: [number, number] };
  createdAt: Date;
  updatedAt: Date;
}

const centreSchema = new Schema<ICentre>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    isPublished: { type: Boolean, default: false },
    location: {
      type: { type: String, enum: ['Point'] },
      // GeoJSON order is [longitude, latitude] - the opposite of how people say it.
      coordinates: { type: [Number] },
    },
  },
  { timestamps: true },
);

// Needed by the public directory (week 6). Declared here so the collection is ready.
centreSchema.index({ location: '2dsphere' });

export const Centre = model<ICentre>('Centre', centreSchema);

export type CentreId = Types.ObjectId;
