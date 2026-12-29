import { Types } from 'mongoose';
import { Centre } from '../../src/modules/centres/centre.model';
import { User } from '../../src/modules/users/user.model';
import { Student } from '../../src/modules/students/student.model';
import { Group } from '../../src/modules/groups/group.model';
import { Session } from '../../src/modules/attendance/session.model';
import { FeeRecord } from '../../src/modules/finance/fee-record.model';
import { Payment } from '../../src/modules/finance/payment.model';
import { hashPassword } from '../../src/common/utils/password';
import { randomToken, sha256 } from '../../src/common/utils/crypto';
import { signAccessToken } from '../../src/common/utils/jwt';
import type { Role } from '../../src/common/auth/roles';

let counter = 0;
const unique = () => {
  counter += 1;
  return `${Date.now()}-${counter}`;
};

export async function createCentre(name = 'Centre') {
  return Centre.create({
    name,
    slug: `centre-${unique()}`,
    location: { type: 'Point', coordinates: [31.2, 30.0] },
  });
}

export async function createUser(centreId: Types.ObjectId | null, role: Role = 'centre_admin', email?: string) {
  return User.create({
    centreId,
    name: `User ${role}`,
    email: email ?? `${role}-${unique()}@example.test`,
    passwordHash: await hashPassword('Passw0rd!123'),
    role,
    isActive: true,
  });
}

export function tokenFor(user: { _id: unknown; centreId?: Types.ObjectId | null; role: Role }): string {
  return signAccessToken({
    sub: String(user._id),
    centreId: user.centreId ? user.centreId.toString() : '',
    role: user.role,
  });
}

export async function createStudent(centreId: Types.ObjectId, overrides: Record<string, unknown> = {}) {
  const qrToken = randomToken(24);
  const student = await Student.create({
    centreId,
    studentCode: overrides.studentCode ?? `ST-${unique()}`,
    fullName: overrides.fullName ?? 'Student One',
    status: 'active',
    qrTokenHash: sha256(qrToken),
    ...overrides,
  });
  return { student, qrToken };
}

export async function createGroup(centreId: Types.ObjectId, overrides: Record<string, unknown> = {}) {
  return Group.create({
    centreId,
    name: overrides.name ?? `Group ${unique()}`,
    capacity: 30,
    schedule: [],
    status: 'active',
    ...overrides,
  });
}

export async function createSession(centreId: Types.ObjectId, groupId: Types.ObjectId, startsAt = new Date(), graceMinutes = 10) {
  return Session.create({
    centreId,
    groupId,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
    graceMinutes,
    status: 'scheduled',
  });
}

export async function createFee(centreId: Types.ObjectId, studentId: Types.ObjectId, overrides: Record<string, unknown> = {}) {
  const amountDue = (overrides.amountDue as number) ?? 60000;
  const discount = (overrides.discount as number) ?? 0;
  return FeeRecord.create({
    centreId,
    studentId,
    period: overrides.period ?? '2026-12',
    amountDue,
    discount,
    netAmountDue: amountDue - discount,
    dueDate: new Date('2026-12-05T00:00:00Z'),
  });
}

export async function createPayment(
  centreId: Types.ObjectId,
  studentId: Types.ObjectId,
  feeRecordId: Types.ObjectId,
  receivedBy: Types.ObjectId,
  amount = 10000,
) {
  return Payment.create({ centreId, studentId, feeRecordId, amount, method: 'cash', receivedBy, paidAt: new Date() });
}
