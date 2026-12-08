import mongoose from 'mongoose';
import axios from 'axios';
import { env } from '../../config/env.js';
import { getIO } from '../../config/socket.js';
import { AuditLog } from '../../models/AuditLog.js';
import { SystemErrorLog } from '../../models/SystemErrorLog.js';
import { Role } from '../../models/Role.js';
import { ALL_PERMISSIONS } from '../../utils/rbac.js';
import { AppError } from '../../utils/AppError.js';

export async function recordAuditLog({
  actor,
  action,
  module,
  recordId = '',
  status = 'SUCCESS',
  details = {},
  ipAddress = '',
}) {
  try {
    await AuditLog.create({
      actorId: actor._id,
      actorEmail: actor.email || '',
      actorRole: actor.adminRole && actor.adminRole !== 'NONE' ? actor.adminRole : actor.role,
      action,
      module,
      recordId: String(recordId || ''),
      status,
      details,
      ipAddress,
    });
  } catch {
    // Non-blocking audit persistence
  }
}

export async function listAuditLogs({ module = '', action = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (module) filter.module = module.toUpperCase();
  if (action) filter.action = { $regex: action, $options: 'i' };

  const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
  const pageSize = Math.min(100, Number(limit));

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    AuditLog.countDocuments(filter),
  ]);

  return { logs, total, page: Number(page), limit: pageSize };
}

export async function listSystemErrors({ page = 1, limit = 25 } = {}) {
  const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
  const pageSize = Math.min(100, Number(limit));
  const [errors, total] = await Promise.all([
    SystemErrorLog.find({}).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    SystemErrorLog.countDocuments(),
  ]);
  return { errors, total, page: Number(page), limit: pageSize };
}

export async function getSystemHealth() {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbStatus = dbStates[mongoose.connection.readyState] || 'unknown';
  const mem = process.memoryUsage();

  let aiHealth = { status: 'UNAVAILABLE' };
  try {
    const res = await axios.get(`${env.aiServiceUrl}/health`, { timeout: 2500 });
    aiHealth = res.data;
  } catch {
    aiHealth = { status: 'OFFLINE', note: 'Python FastAPI service not reachable' };
  }

  return {
    nodeService: 'UP',
    uptimeSeconds: Math.round(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    database: {
      status: dbStatus,
      name: mongoose.connection.name || 'ticket_orbit',
    },
    socketIO: {
      initialized: Boolean(getIO()),
    },
    aiService: aiHealth,
    timestamp: new Date().toISOString(),
  };
}

export async function listRoles() {
  return Role.find({}).sort({ isSystemRole: -1, code: 1 }).lean();
}

export async function createRole({ actor, code, name, description = '', permissions = [] }) {
  if (!code || !name) {
    throw new AppError('Role code and name are required.', 400, 'INVALID_ROLE');
  }
  const validPerms = permissions.filter((p) => ALL_PERMISSIONS.includes(p));
  const role = await Role.create({
    code: code.toUpperCase().trim(),
    name: name.trim(),
    description,
    permissions: validPerms,
    isSystemRole: false,
  });

  await recordAuditLog({
    actor,
    action: 'CREATE_ROLE',
    module: 'ROLES',
    recordId: role._id,
    details: { code: role.code, permissions: validPerms },
  });

  return role.toObject();
}

export async function updateRole({ actor, id, name, description, permissions }) {
  const role = await Role.findById(id);
  if (!role) throw new AppError('Role not found.', 404, 'ROLE_NOT_FOUND');

  if (name) role.name = name.trim();
  if (description !== undefined) role.description = description;
  if (Array.isArray(permissions)) {
    role.permissions = permissions.filter((p) => ALL_PERMISSIONS.includes(p));
  }
  await role.save();

  await recordAuditLog({
    actor,
    action: 'UPDATE_ROLE',
    module: 'ROLES',
    recordId: role._id,
    details: { code: role.code, permissions: role.permissions },
  });

  return role.toObject();
}

export function listAllPermissions() {
  return ALL_PERMISSIONS;
}
