import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { resolveUserPermissions } from '../utils/rbac.js';

function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function sanitizeUser(userDoc) {
  const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  obj.effectivePermissions = resolveUserPermissions(obj);
  return obj;
}

export async function registerUser({
  fullName,
  email,
  password,
  phone = '',
  age,
  gender = 'PREFER_NOT_TO_SAY',
  preferredBerth = 'ANY',
}) {
  if (!fullName || !email || !password) {
    throw new AppError('Full name, email, and password are required.', 400, 'MISSING_FIELDS');
  }
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400, 'WEAK_PASSWORD');
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName: fullName.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    phone,
    ...(age ? { age: Number(age) } : {}),
    gender,
    preferredBerth,
  });

  const token = signToken(user);
  return { user: sanitizeUser(user), token };
}

export async function loginUser({ email, password }) {
  if (!email || !password) {
    throw new AppError('Email and password are required.', 400, 'MISSING_CREDENTIALS');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }
  if (user.isActive === false) {
    throw new AppError(
      'Your account has been deactivated by an administrator.',
      403,
      'ACCOUNT_DEACTIVATED'
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  return { user: sanitizeUser(user), token };
}

export async function getUserProfile(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  return sanitizeUser(user);
}

export async function updateUserProfile(userId, updates) {
  const allowedFields = [
    'fullName',
    'phone',
    'age',
    'gender',
    'idProofType',
    'idProofNumber',
    'preferredBerth',
    'fcmToken',
    'preferences',
  ];

  const payload = {};
  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      payload[field] = updates[field];
    }
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: payload },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  return sanitizeUser(user);
}
