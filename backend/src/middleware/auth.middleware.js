import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { resolveUserPermissions } from '../utils/rbac.js';

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.userId);
    if (!user) {
      return next(new AppError('User account no longer exists.', 401, 'UNAUTHORIZED'));
    }
    if (user.isActive === false) {
      return next(new AppError('Account is deactivated.', 403, 'ACCOUNT_DEACTIVATED'));
    }

    req.user = user;
    req.userPermissions = resolveUserPermissions(user);
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please log in again.', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN'));
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.userId);
    if (user) req.user = user;
    return next();
  } catch {
    return next();
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return next(new AppError('Administrator privileges required for this resource.', 403, 'FORBIDDEN'));
  }
  return next();
}

export function requireStaffOrAdmin(req, res, next) {
  if (!req.user || !['STAFF', 'ADMIN'].includes(req.user.role)) {
    return next(
      new AppError('Authorized railway staff or admin access required.', 403, 'FORBIDDEN')
    );
  }
  return next();
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(
        new AppError('Administrator privileges required for this resource.', 403, 'FORBIDDEN')
      );
    }
    const perms = req.userPermissions || resolveUserPermissions(req.user);
    if (!perms.includes(permission)) {
      return next(
        new AppError(
          `Missing required administrative permission: ${permission}`,
          403,
          'INSUFFICIENT_PERMISSION'
        )
      );
    }
    return next();
  };
}
