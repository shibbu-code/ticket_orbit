export const ALL_PERMISSIONS = [
  'DASHBOARD_VIEW',
  'TRAINS_MANAGE',
  'BOOKINGS_VIEW',
  'BOOKINGS_MANAGE',
  'PASSENGERS_VIEW',
  'PASSENGERS_MANAGE',
  'AI_ANALYTICS_VIEW',
  'OPERATIONS_VIEW',
  'SUPPORT_MANAGE',
  'VENDORS_MANAGE',
  'REVENUE_VIEW',
  'REPORTS_EXPORT',
  'ROLES_MANAGE',
  'AUDIT_VIEW',
  'SYSTEM_HEALTH_VIEW',
];

export const ROLE_PERMISSION_DEFAULTS = {
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  TRAIN_MANAGER: ['DASHBOARD_VIEW', 'TRAINS_MANAGE', 'OPERATIONS_VIEW', 'REPORTS_EXPORT'],
  BOOKING_MANAGER: ['DASHBOARD_VIEW', 'BOOKINGS_VIEW', 'BOOKINGS_MANAGE', 'PASSENGERS_VIEW', 'REPORTS_EXPORT'],
  CUSTOMER_SUPPORT: ['DASHBOARD_VIEW', 'PASSENGERS_VIEW', 'SUPPORT_MANAGE', 'REPORTS_EXPORT'],
  FOOD_VENDOR_MANAGER: ['DASHBOARD_VIEW', 'VENDORS_MANAGE', 'REPORTS_EXPORT'],
  ANALYTICS_VIEWER: [
    'DASHBOARD_VIEW',
    'BOOKINGS_VIEW',
    'PASSENGERS_VIEW',
    'AI_ANALYTICS_VIEW',
    'OPERATIONS_VIEW',
    'REVENUE_VIEW',
    'REPORTS_EXPORT',
    'SYSTEM_HEALTH_VIEW',
  ],
};

export function resolveUserPermissions(user) {
  if (!user) return [];
  if (user.role !== 'ADMIN') return [];
  // Backwards compatibility: Part 1-4 seeded ADMIN users without explicit adminRole default to SUPER_ADMIN
  const effectiveRole =
    user.adminRole && user.adminRole !== 'NONE' ? user.adminRole : 'SUPER_ADMIN';
  const basePerms = ROLE_PERMISSION_DEFAULTS[effectiveRole] || [];
  const customPerms = Array.isArray(user.permissions) ? user.permissions : [];
  return [...new Set([...basePerms, ...customPerms])];
}
