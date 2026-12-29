import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './common/utils/logger';
import { startNotificationWorker } from './workers/notification.worker';
import { getNotificationQueue } from './infrastructure/queue/notification.queue';

async function main() {
  await connectDatabase();
  logger.info('database_connected');

  await startNotificationWorker();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('server_started', { port: env.PORT, env: env.NODE_ENV });
  });

  const shutdown = async (signal: string) => {
    logger.info('shutdown', { signal });
    server.close();
    await getNotificationQueue().close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  logger.error('startup_failed', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
});
