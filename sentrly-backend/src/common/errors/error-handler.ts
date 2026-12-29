import { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { AppError } from './app-error';
import { logger } from '../utils/logger';
import { env } from '../../config/env';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} does not exist`));
};

function mapMongoDuplicateKey(error: mongoose.mongo.MongoServerError): AppError {
  const key = Object.keys((error as unknown as { keyPattern?: Record<string, unknown> }).keyPattern ?? {}).join(', ');
  return AppError.conflict(
    'DUPLICATE_KEY',
    key ? `A record with the same ${key.replace(/,/g, ', ')} already exists in this centre` : 'Duplicate record',
  );
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof ZodError) {
    appError = AppError.validation('Validation failed', error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    })));
  } else if (error instanceof mongoose.Error.ValidationError) {
    appError = AppError.validation(
      'Validation failed',
      Object.values(error.errors).map((issue) => ({ field: issue.path, message: issue.message })),
    );
  } else if (error instanceof mongoose.Error.CastError) {
    appError = new AppError(400, 'INVALID_ID', `"${error.path}" is not a valid id`);
  } else if ((error as { code?: number }).code === 11000) {
    appError = mapMongoDuplicateKey(error as mongoose.mongo.MongoServerError);
  } else if (error?.name === 'TokenExpiredError') {
    appError = new AppError(401, 'TOKEN_EXPIRED', 'The token has expired');
  } else if (error?.name === 'JsonWebTokenError') {
    appError = new AppError(401, 'INVALID_TOKEN', 'The token is not valid');
  } else {
    appError = new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
    logger.error('unhandled_error', {
      method: req.method,
      path: req.path,
      error: error instanceof Error ? error.message : String(error),
      stack: env.NODE_ENV === 'production' ? undefined : error instanceof Error ? error.stack : undefined,
    });
  }

  res.status(appError.statusCode).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
    },
  });
};
