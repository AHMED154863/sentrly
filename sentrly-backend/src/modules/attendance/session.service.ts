import { AppError } from '../../common/errors/app-error';
import { TenantContext } from '../../common/tenant/tenant-context';
import { GroupRepository } from '../groups/group.repository';
import { SessionRepository } from './session.repository';
import { CreateSessionInput } from './session.schemas';

export async function createSession(tenant: TenantContext, groupId: string, input: CreateSessionInput) {
  // The group must belong to this centre, otherwise the session is created nowhere.
  await new GroupRepository(tenant).findByIdOrFail(groupId);

  if (input.endsAt <= input.startsAt) {
    throw AppError.badRequest('endsAt must be after startsAt');
  }

  return new SessionRepository(tenant).create({
    groupId,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    graceMinutes: input.graceMinutes,
    status: 'scheduled',
  });
}
