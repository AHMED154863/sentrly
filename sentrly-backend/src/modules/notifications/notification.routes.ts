import { Router } from 'express';
import { asyncHandler } from '../../common/utils/async-handler';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { getAuth, getTenant } from '../../common/http/request-context';
import {
  consentParamsSchema,
  createNotificationSchema,
  grantConsentSchema,
  idParamSchema,
  listNotificationsQuerySchema,
  ListNotificationsQuery,
} from './notification.schemas';
import {
  createNotification,
  getNotification,
  grantConsent,
  listNotifications,
  listConsents,
  notificationStats,
  repairCentreNotifications,
  retryNotification,
  revokeConsent,
} from './notification.service';

export const notificationRouter = Router();
const staff = authorize('centre_owner', 'centre_admin', 'accountant');

notificationRouter.get(
  '/',
  staff,
  validate({ query: listNotificationsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listNotifications(getTenant(req), req.query as unknown as ListNotificationsQuery);
    res.json({ data: result.items, meta: { total: result.total, page: result.page, limit: result.limit, pages: result.pages } });
  }),
);

notificationRouter.post(
  '/outbox/repair',
  authorize('centre_owner', 'centre_admin'),
  asyncHandler(async (req, res) => {
    res.json({ data: await repairCentreNotifications(getTenant(req)) });
  }),
);

notificationRouter.get(
  '/stats',
  staff,
  asyncHandler(async (req, res) => {
    res.json({ data: await notificationStats(getTenant(req)) });
  }),
);

notificationRouter.post(
  '/',
  staff,
  validate({ body: createNotificationSchema }),
  asyncHandler(async (req, res) => {
    const result = await createNotification(getTenant(req), req.body, getAuth(req).userId);
    res.status(result.created ? 201 : 200).json({ data: result.notification, meta: { created: result.created } });
  }),
);

notificationRouter.get(
  '/consents',
  staff,
  asyncHandler(async (req, res) => {
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    res.json({ data: await listConsents(getTenant(req), studentId) });
  }),
);

notificationRouter.post(
  '/consents',
  authorize('centre_owner', 'centre_admin'),
  validate({ body: grantConsentSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ data: await grantConsent(getTenant(req), req.body, getAuth(req).userId) });
  }),
);

notificationRouter.delete(
  '/consents/:studentId/:channel',
  authorize('centre_owner', 'centre_admin'),
  validate({ params: consentParamsSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await revokeConsent(getTenant(req), req.params.studentId, req.params.channel) });
  }),
);

notificationRouter.get(
  '/:id',
  staff,
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await getNotification(getTenant(req), req.params.id) });
  }),
);

notificationRouter.post(
  '/:id/retry',
  staff,
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json({ data: await retryNotification(getTenant(req), req.params.id) });
  }),
);
