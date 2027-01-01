import express, { Router } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env';
import { authenticate } from './common/middleware/authenticate';
import { requireTenant } from './common/middleware/require-tenant';
import { requestLogger } from './common/middleware/request-logger';
import { errorHandler, notFoundHandler } from './common/errors/error-handler';
import { authRouter } from './modules/auth/auth.routes';
import { studentRouter } from './modules/students/student.routes';
import { groupRouter } from './modules/groups/group.routes';
import { attendanceRouter } from './modules/attendance/attendance.routes';
import { financeRouter } from './modules/finance/finance.routes';
import { userRouter } from './modules/users/user.routes';
import { centreRouter } from './modules/centres/centre.routes';
import { teacherRouter } from './modules/teachers/teacher.routes';
import { parentRouter } from './modules/parents/parent.routes';
import { childrenRouter } from './modules/children/children.routes';
import { notificationRouter } from './modules/notifications/notification.routes';
import { directoryRouter } from './modules/directory/directory.routes';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()), credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(requestLogger);

  app.get('/health', (_req, res) => {
    res.json({ data: { status: 'ok', service: 'sentrly-backend' } });
  });

  app.use('/api/v1/auth', authRouter);
  // The public directory is open: no token, published centres only.
  app.use('/api/v1/public', directoryRouter);

  // Every centre endpoint sits behind authentication and the tenant context.
  const centreApi = Router();
  centreApi.use(authenticate, requireTenant);
  centreApi.use('/students', studentRouter);
  centreApi.use('/groups', groupRouter);
  centreApi.use('/attendance', attendanceRouter);
  // Mounted at the root: the finance endpoints are /fees, /payments and /finance/summary.
  centreApi.use('/', financeRouter);
  centreApi.use('/users', userRouter);
  centreApi.use('/teachers', teacherRouter);
  centreApi.use('/parents', parentRouter);
  centreApi.use('/me', childrenRouter);
  centreApi.use('/notifications', notificationRouter);
  centreApi.use('/centres', centreRouter);
  app.use('/api/v1', centreApi);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
