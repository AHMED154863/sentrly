export type Role = 'super_admin' | 'centre_owner' | 'centre_admin' | 'accountant' | 'teacher' | 'assistant' | 'parent';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  centreId: string | null;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface Paged<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; pages: number };
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface Student {
  _id: string;
  studentCode: string;
  fullName: string;
  gradeId?: string;
  status: 'active' | 'inactive' | 'archived';
}

export interface Group {
  _id: string;
  name: string;
  subjectId?: string;
  capacity: number;
  status: 'active' | 'archived';
}

export interface Session {
  _id: string;
  groupId: string;
  startsAt: string;
  endsAt: string;
  graceMinutes: number;
}

export interface AttendanceRecord {
  _id: string;
  studentId: string;
  sessionId: string;
  status: 'present' | 'late' | 'absent';
  scannedAt?: string;
  recordedAt: string;
  source: 'online' | 'offline_sync';
}

export interface FeeRecord {
  _id: string;
  studentId: string;
  period: string;
  amountDue: number;
  discount: number;
  netAmountDue: number;
  totalPaid: number;
  remaining: number;
  dueDate: string;
}

export interface Payment {
  _id: string;
  studentId: string;
  feeRecordId: string;
  amount: number;
  method: 'cash' | 'bank_transfer' | 'other';
  paidAt: string;
}

export interface FinanceSummary {
  currency: string;
  unit: string;
  totalDue: number;
  totalCollected: number;
  outstanding: number;
}

export interface NotificationItem {
  _id: string;
  type: string;
  channel: 'email' | 'sms' | 'whatsapp';
  status: 'pending' | 'processing' | 'sent' | 'failed';
  recipient: string;
  body: string;
  attempts: number;
  maxAttempts: number;
  lastError?: string | null;
  createdAt: string;
  sentAt?: string | null;
}

export interface NotificationAttempt {
  attemptNumber: number;
  provider: string;
  outcome: 'sent' | 'failed';
  error?: string | null;
  finishedAt: string;
}

export interface PublicCentre {
  _id: string;
  name: string;
  slug: string;
  address?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  distanceMeters?: number;
}

export interface NotificationStats {
  byStatus: Record<string, number>;
  byChannel: Record<string, number>;
}

export interface Parent {
  _id: string;
  fullName: string;
  phone?: string;
  email?: string;
  relation: 'father' | 'mother' | 'guardian';
  userId?: string;
}

export interface Child {
  id: string;
  fullName: string;
  studentCode: string;
  status: 'active' | 'inactive' | 'archived';
}

export interface ChildAttendance {
  summary: { present: number; late: number; absent: number; total: number };
  rows: Array<{
    id: string;
    status: 'present' | 'late' | 'absent';
    recordedAt: string;
    source: 'online' | 'offline_sync';
    sessionStartsAt: string | null;
  }>;
}

export interface ChildFinance {
  summary: { totalDue: number; totalPaid: number; remaining: number; inCredit: boolean };
  fees: Array<{ id: string; period: string; netAmountDue: number; dueDate: string }>;
  payments: Array<{ id: string; amount: number; method: 'cash' | 'bank_transfer' | 'other'; paidAt: string; reference: string | null }>;
}

export interface Consent {
  _id: string;
  studentId: string;
  channel: 'email' | 'sms' | 'whatsapp';
  grantedAt: string;
}
