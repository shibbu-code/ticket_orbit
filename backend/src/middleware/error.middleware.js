import { AppError } from '../utils/AppError.js';
import { SystemErrorLog } from '../models/SystemErrorLog.js';

export function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let code = err.code || 'INTERNAL_ERROR';
  let details = err.details || null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => e.message);
    message = details.join('; ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_CONFLICT';
    const keys = Object.keys(err.keyPattern || {});
    if (keys.includes('activeSegmentKeys')) {
      message = 'One or more requested seats were just allocated for an overlapping segment. Please retry.';
      code = 'SEAT_SEGMENT_CONFLICT';
    } else if (keys.includes('email')) {
      message = 'An account with this email already exists.';
    } else {
      message = `Duplicate value for ${keys.join(', ')}`;
    }
  }

  if (statusCode >= 500) {
    console.error('[ErrorHandler]', err);
  }

  // Non-blocking error audit for System Monitoring (never logs tokens or passwords)
  if (statusCode >= 400 && req.originalUrl !== '/api/admin/system/logs') {
    SystemErrorLog.create({
      method: req.method,
      path: req.originalUrl.split('?')[0],
      statusCode,
      errorCode: code,
      message,
      userId: req.user?._id || null,
    }).catch(() => {});
  }

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(details ? { details } : {}),
  });
}
