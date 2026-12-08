import { Router } from 'express';
import { protect, requirePermission } from '../middleware/auth.middleware.js';
import {
  getAdminDashboardAnalytics,
  getAdminDashboardSummary,
} from '../services/admin/adminDashboard.service.js';
import {
  createAdminStation,
  createAdminTrain,
  deactivateAdminTrain,
  getTrainCoachesAndSeats,
  listAdminStations,
  listAdminTrains,
  updateAdminTrain,
} from '../services/admin/adminTrain.service.js';
import {
  getPassengerDetails360,
  listPassengersAndStaff,
  updateAccountRoleAndPermissions,
  updatePassengerAccountStatus,
} from '../services/admin/adminPassenger.service.js';
import {
  getAdminBookingAnalytics,
  getAdminBookingDetails,
  listAdminBookings,
  listGlobalWaitingQueue,
} from '../services/admin/adminBooking.service.js';
import {
  getAdminAiAnalyticsData,
  getAdminAiModelPerformanceData,
  getAllTrainsOccupancy,
  getOperationsOverview,
} from '../services/admin/adminOperations.service.js';
import {
  listAdminAccessibility,
  listAdminComplaints,
  listAdminEmergency,
  listAdminLostFound,
} from '../services/admin/adminSupport.service.js';
import {
  createVendor,
  listVendorsWithAnalytics,
  toggleVendorStatus,
  updateVendor,
} from '../services/admin/adminVendor.service.js';
import {
  getRevenueOverview,
  listTransactions,
} from '../services/admin/adminRevenue.service.js';
import {
  buildReportDownload,
  generateAdminReport,
  listAdminReports,
} from '../services/admin/adminReport.service.js';
import {
  createRole,
  getSystemHealth,
  listAllPermissions,
  listAuditLogs,
  listRoles,
  listSystemErrors,
  updateRole,
} from '../services/admin/auditSystem.service.js';

const router = Router();

router.use(protect);

// 1. Admin Dashboard
router.get('/dashboard', requirePermission('DASHBOARD_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminDashboardSummary(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard/analytics', requirePermission('DASHBOARD_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminDashboardAnalytics(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 2. Train, Route, Station, Coach & Seat Management
router.get('/trains', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const data = await listAdminTrains(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/trains', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const data = await createAdminTrain({ actor: req.user, ...req.body });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.put('/trains/:id', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const train = await updateAdminTrain({ actor: req.user, id: req.params.id, updates: req.body });
    res.json({ success: true, data: { train } });
  } catch (err) {
    next(err);
  }
});

router.delete('/trains/:id', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const train = await deactivateAdminTrain({ actor: req.user, id: req.params.id });
    res.json({ success: true, data: { train } });
  } catch (err) {
    next(err);
  }
});

router.get('/stations', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const stations = await listAdminStations();
    res.json({ success: true, data: { stations } });
  } catch (err) {
    next(err);
  }
});

router.post('/stations', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const station = await createAdminStation({ actor: req.user, ...req.body });
    res.status(201).json({ success: true, data: { station } });
  } catch (err) {
    next(err);
  }
});

router.get('/trains/:id/coaches', requirePermission('TRAINS_MANAGE'), async (req, res, next) => {
  try {
    const data = await getTrainCoachesAndSeats(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 3. Passenger & Admin Staff Management
router.get('/passengers', requirePermission('PASSENGERS_VIEW'), async (req, res, next) => {
  try {
    const data = await listPassengersAndStaff(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/passengers/:id', requirePermission('PASSENGERS_VIEW'), async (req, res, next) => {
  try {
    const data = await getPassengerDetails360(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/passengers/:id/status', requirePermission('PASSENGERS_MANAGE'), async (req, res, next) => {
  try {
    const user = await updatePassengerAccountStatus({
      actor: req.user,
      targetUserId: req.params.id,
      isActive: req.body.isActive,
    });
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
});

router.patch('/passengers/:id/role', requirePermission('ROLES_MANAGE'), async (req, res, next) => {
  try {
    const user = await updateAccountRoleAndPermissions({
      actor: req.user,
      targetUserId: req.params.id,
      role: req.body.role,
      adminRole: req.body.adminRole,
      permissions: req.body.permissions,
    });
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
});

// 4. Booking & Waiting List Management
router.get('/bookings', requirePermission('BOOKINGS_VIEW'), async (req, res, next) => {
  try {
    const data = await listAdminBookings(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings/analytics', requirePermission('BOOKINGS_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminBookingAnalytics();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings/:id', requirePermission('BOOKINGS_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminBookingDetails(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/waiting-list', requirePermission('BOOKINGS_VIEW'), async (req, res, next) => {
  try {
    const data = await listGlobalWaitingQueue(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 5. AI Analytics Integration
router.get('/ai/analytics', requirePermission('AI_ANALYTICS_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminAiAnalyticsData();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/ai/model-performance', requirePermission('AI_ANALYTICS_VIEW'), async (req, res, next) => {
  try {
    const data = await getAdminAiModelPerformanceData();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 6. Real-Time Operations Monitoring
router.get('/operations', requirePermission('OPERATIONS_VIEW'), async (req, res, next) => {
  try {
    const data = await getOperationsOverview({ journeyDate: req.query.date });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/operations/occupancy', requirePermission('OPERATIONS_VIEW'), async (req, res, next) => {
  try {
    const data = await getAllTrainsOccupancy({ journeyDate: req.query.date });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 7. Support Management
router.get('/support/complaints', requirePermission('SUPPORT_MANAGE'), async (req, res, next) => {
  try {
    const data = await listAdminComplaints(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/support/lost-found', requirePermission('SUPPORT_MANAGE'), async (req, res, next) => {
  try {
    const data = await listAdminLostFound(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/support/accessibility', requirePermission('SUPPORT_MANAGE'), async (req, res, next) => {
  try {
    const data = await listAdminAccessibility(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/support/emergency', requirePermission('SUPPORT_MANAGE'), async (req, res, next) => {
  try {
    const data = await listAdminEmergency(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 8. Food Vendor Management
router.get('/vendors', requirePermission('VENDORS_MANAGE'), async (req, res, next) => {
  try {
    const vendors = await listVendorsWithAnalytics();
    res.json({ success: true, data: { vendors } });
  } catch (err) {
    next(err);
  }
});

router.post('/vendors', requirePermission('VENDORS_MANAGE'), async (req, res, next) => {
  try {
    const vendor = await createVendor({ actor: req.user, ...req.body });
    res.status(201).json({ success: true, data: { vendor } });
  } catch (err) {
    next(err);
  }
});

router.put('/vendors/:id', requirePermission('VENDORS_MANAGE'), async (req, res, next) => {
  try {
    const vendor = await updateVendor({ actor: req.user, id: req.params.id, updates: req.body });
    res.json({ success: true, data: { vendor } });
  } catch (err) {
    next(err);
  }
});

router.patch('/vendors/:id/status', requirePermission('VENDORS_MANAGE'), async (req, res, next) => {
  try {
    const vendor = await toggleVendorStatus({
      actor: req.user,
      id: req.params.id,
      isActive: req.body.isActive,
    });
    res.json({ success: true, data: { vendor } });
  } catch (err) {
    next(err);
  }
});

// 9. Revenue & Transactions
router.get('/revenue/overview', requirePermission('REVENUE_VIEW'), async (req, res, next) => {
  try {
    const data = await getRevenueOverview(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/revenue/transactions', requirePermission('REVENUE_VIEW'), async (req, res, next) => {
  try {
    const data = await listTransactions(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 10. Reports & Exports (CSV, XLSX, PDF)
router.post('/reports/generate', requirePermission('REPORTS_EXPORT'), async (req, res, next) => {
  try {
    const report = await generateAdminReport({
      actor: req.user,
      userPermissions: req.userPermissions || [],
      reportType: req.body.reportType,
      format: req.body.format || 'CSV',
      filters: req.body.filters || {},
    });
    res.status(201).json({ success: true, data: { report } });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', requirePermission('REPORTS_EXPORT'), async (req, res, next) => {
  try {
    const reports = await listAdminReports();
    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/:id/download', requirePermission('REPORTS_EXPORT'), async (req, res, next) => {
  try {
    const { filename, mimeType, buffer } = await buildReportDownload({
      reportId: req.params.id,
      userPermissions: req.userPermissions || [],
    });
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// 11. Roles, Permissions, Audit Logs & System Health
router.get('/roles', requirePermission('ROLES_MANAGE'), async (req, res, next) => {
  try {
    const roles = await listRoles();
    res.json({ success: true, data: { roles } });
  } catch (err) {
    next(err);
  }
});

router.post('/roles', requirePermission('ROLES_MANAGE'), async (req, res, next) => {
  try {
    const role = await createRole({ actor: req.user, ...req.body });
    res.status(201).json({ success: true, data: { role } });
  } catch (err) {
    next(err);
  }
});

router.put('/roles/:id', requirePermission('ROLES_MANAGE'), async (req, res, next) => {
  try {
    const role = await updateRole({ actor: req.user, id: req.params.id, ...req.body });
    res.json({ success: true, data: { role } });
  } catch (err) {
    next(err);
  }
});

router.get('/permissions', requirePermission('ROLES_MANAGE'), (req, res) => {
  res.json({ success: true, data: { permissions: listAllPermissions() } });
});

router.get('/audit-logs', requirePermission('AUDIT_VIEW'), async (req, res, next) => {
  try {
    const data = await listAuditLogs(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/system/health', requirePermission('SYSTEM_HEALTH_VIEW'), async (req, res, next) => {
  try {
    const data = await getSystemHealth();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/system/logs', requirePermission('SYSTEM_HEALTH_VIEW'), async (req, res, next) => {
  try {
    const data = await listSystemErrors(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
