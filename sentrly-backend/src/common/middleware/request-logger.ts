import { RequestHandler } from 'express';
import { logger } from '../utils/logger';

/** Method, path, status and duration only. No bodies, no query strings, no phone numbers. */
export const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    logger.info('request', {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms: Math.round(ms),
    });
  });
  next();
};
