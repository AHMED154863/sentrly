import mongoose from 'mongoose';
import { clearDatabase } from './helpers/db';
import { startNotificationWorker } from '../src/workers/notification.worker';
import { resetNotificationQueue } from '../src/infrastructure/queue/notification.queue';

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI as string);
  // Build every index now, so the unique indexes that enforce isolation really exist.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  // In production the worker runs in its own process; in tests it runs in-band.
  await startNotificationWorker();
});

beforeEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await resetNotificationQueue();
  await mongoose.disconnect();
});
