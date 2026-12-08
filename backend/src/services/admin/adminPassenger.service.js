import { User } from '../../models/User.js';
import { Booking } from '../../models/Booking.js';
import { Complaint } from '../../models/Complaint.js';
import { AccessibilityRequest } from '../../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../../models/EmergencyRequest.js';
import { AppError } from '../../utils/AppError.js';
import { ALL_PERMISSIONS, resolveUserPermissions } from '../../utils/rbac.js';
import { recordAuditLog } from './auditSystem.service.js';

function maskUserForAdmin(u) {
  const obj = u.toObject ? u.toObject() : { ...u };
  delete obj.passwordHash;
  if (obj.idProofNumber && obj.idProofNumber.length > 4) {
    obj.idProofNumber = `****${obj.idProofNumber.slice(-4)}`;
  }
  obj.effectivePermissions = resolveUserPermissions(obj);
  return obj;
}

export async function listPassengersAndStaff({ q = '', role = '', isActive = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (role) filter.role = role.toUpperCase();
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;
  if (q) {
    filter.$or = [
      { fullName: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ];
  }

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(maskUserForAdmin),
    total,
    page: Number(page),
    limit: pageSize,
  };
}

export async function getPassengerDetails360(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');

  const [bookings, complaints, accessibility, emergency] = await Promise.all([
    Booking.find({ user: userId }).sort({ createdAt: -1 }).populate('train', 'trainNumber name').lean(),
    Complaint.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    AccessibilityRequest.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    EmergencyRequest.find({ user: userId }).sort({ createdAt: -1 }).lean(),
  ]);

  return {
    user: maskUserForAdmin(user),
    bookings,
    complaints,
    assistanceRequests: [...accessibility, ...emergency],
  };
}

export async function updatePassengerAccountStatus({ actor, targetUserId, isActive }) {
  if (String(actor._id) === String(targetUserId) && isActive === false) {
    throw new AppError('Administrators cannot deactivate their own account.', 400, 'SELF_DEACTIVATE_BLOCKED');
  }

  const user = await User.findByIdAndUpdate(
    targetUserId,
    { $set: { isActive: Boolean(isActive) } },
    { new: true }
  );
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  await recordAuditLog({
    actor,
    action: isActive ? 'ACTIVATE_ACCOUNT' : 'DEACTIVATE_ACCOUNT',
    module: 'PASSENGERS',
    recordId: user._id,
    details: { targetEmail: user.email, isActive: user.isActive },
  });

  return maskUserForAdmin(user);
}

export async function updateAccountRoleAndPermissions({
  actor,
  targetUserId,
  role,
  adminRole = 'NONE',
  permissions = [],
}) {
  if (String(actor._id) === String(targetUserId) && (role !== 'ADMIN' || (adminRole !== 'SUPER_ADMIN' && adminRole !== 'NONE'))) {
    throw new AppError('Cannot demote your own Super Admin privileges.', 400, 'SELF_DEMOTE_BLOCKED');
  }

  const user = await User.findById(targetUserId);
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  const prev = { role: user.role, adminRole: user.adminRole };
  if (role) user.role = role.toUpperCase();
  if (adminRole) user.adminRole = adminRole.toUpperCase();
  if (Array.isArray(permissions)) {
    user.permissions = permissions.filter((p) => ALL_PERMISSIONS.includes(p));
  }
  await user.save();

  await recordAuditLog({
    actor,
    action: 'UPDATE_USER_ROLE',
    module: 'ROLES',
    recordId: user._id,
    details: { targetEmail: user.email, previous: prev, updated: { role: user.role, adminRole: user.adminRole } },
  });

  return maskUserForAdmin(user);
}
