import { Schema, Types, model } from 'mongoose';

export interface IAttendance {
  centreId: Types.ObjectId;
  studentId: Types.ObjectId;
  sessionId: Types.ObjectId;
  status: 'present' | 'late' | 'absent';
  scannedAt?: Date | null;
  recordedAt: Date;
  source: 'online' | 'offline_sync';
  idempotencyKey: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    centreId: { type: Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
    status: { type: String, enum: ['present', 'late', 'absent'], required: true },
    scannedAt: { type: Date, default: null },
    recordedAt: { type: Date, required: true },
    source: { type: String, enum: ['online', 'offline_sync'], default: 'online' },
    idempotencyKey: { type: String, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

// The database itself refuses a second attendance row for the same student and session.
attendanceSchema.index({ centreId: 1, sessionId: 1, studentId: 1 }, { unique: true });
attendanceSchema.index({ centreId: 1, idempotencyKey: 1 }, { unique: true });

export const Attendance = model<IAttendance>('Attendance', attendanceSchema);
