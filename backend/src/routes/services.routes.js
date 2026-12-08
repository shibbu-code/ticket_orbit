import { Router } from 'express';
import { protect, requireAdmin, requireStaffOrAdmin } from '../middleware/auth.middleware.js';
import { optionalImageUpload } from '../middleware/upload.middleware.js';
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  listExpenses,
  updateExpense,
} from '../services/services/expense.service.js';
import {
  createFoodItem,
  createFoodOrder,
  getFoodOrderById,
  listFoodMenu,
  listFoodOrders,
  updateFoodItem,
  updateFoodOrderStatus,
} from '../services/services/food.service.js';
import {
  createComplaint,
  getComplaintById,
  listComplaints,
  updateComplaintStatus,
} from '../services/services/complaint.service.js';
import {
  createLostFoundReport,
  listAllClaimsForAdmin,
  listLostFoundReports,
  listMyClaims,
  reviewLostFoundClaim,
  submitLostFoundClaim,
} from '../services/services/lostFound.service.js';
import {
  createAccessibilityRequest,
  createEmergencyRequest,
  getEmergencyDirectory,
  getStationAccessibilityDirectory,
  listAccessibilityRequests,
  listEmergencyRequests,
  updateAccessibilityStatus,
  updateEmergencyStatus,
} from '../services/services/assistance.service.js';
import {
  createReminder,
  getSmartTravelCompanion,
  listReminders,
  toggleReminder,
} from '../services/services/companion.service.js';

const router = Router();

router.use(protect);

// 1. Travel Expenses
router.post('/expenses', async (req, res, next) => {
  try {
    const expense = await createExpense({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, data: { expense } });
  } catch (err) {
    next(err);
  }
});

router.get('/expenses', async (req, res, next) => {
  try {
    const expenses = await listExpenses(req.user._id);
    res.json({ success: true, data: { expenses } });
  } catch (err) {
    next(err);
  }
});

router.get('/expenses/:id', async (req, res, next) => {
  try {
    const expense = await getExpenseById(req.user._id, req.params.id);
    res.json({ success: true, data: { expense } });
  } catch (err) {
    next(err);
  }
});

router.put('/expenses/:id', async (req, res, next) => {
  try {
    const expense = await updateExpense(req.user._id, req.params.id, req.body);
    res.json({ success: true, data: { expense } });
  } catch (err) {
    next(err);
  }
});

router.delete('/expenses/:id', async (req, res, next) => {
  try {
    const result = await deleteExpense(req.user._id, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// 2. Smart Food Ordering & Demo Vendor
router.get('/food', async (req, res, next) => {
  try {
    const items = await listFoodMenu({
      category: req.query.category || '',
      stationCode: req.query.stationCode || '',
      includeUnavailable: req.query.all === 'true' && ['STAFF', 'ADMIN'].includes(req.user.role),
    });
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

router.post('/food', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const item = await createFoodItem(req.body);
    res.status(201).json({ success: true, data: { item } });
  } catch (err) {
    next(err);
  }
});

router.patch('/food/:id', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const item = await updateFoodItem(req.params.id, req.body);
    res.json({ success: true, data: { item } });
  } catch (err) {
    next(err);
  }
});

router.post('/food/orders', async (req, res, next) => {
  try {
    const order = await createFoodOrder({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, data: { order } });
  } catch (err) {
    next(err);
  }
});

router.get('/food/orders', async (req, res, next) => {
  try {
    const orders = await listFoodOrders({ userId: req.user._id, role: req.user.role });
    res.json({ success: true, data: { orders } });
  } catch (err) {
    next(err);
  }
});

router.get('/food/orders/:id', async (req, res, next) => {
  try {
    const order = await getFoodOrderById({
      userId: req.user._id,
      role: req.user.role,
      orderId: req.params.id,
    });
    res.json({ success: true, data: { order } });
  } catch (err) {
    next(err);
  }
});

router.patch('/food/orders/:id/status', async (req, res, next) => {
  try {
    const order = await updateFoodOrderStatus({
      userId: req.user._id,
      role: req.user.role,
      orderId: req.params.id,
      status: req.body.status,
      notes: req.body.notes,
    });
    res.json({ success: true, data: { order } });
  } catch (err) {
    next(err);
  }
});

// 3. Complaints
router.post('/complaints', optionalImageUpload('image'), async (req, res, next) => {
  try {
    const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : req.body.attachmentUrl || '';
    const complaint = await createComplaint({
      userId: req.user._id,
      bookingId: req.body.bookingId || null,
      category: req.body.category,
      description: req.body.description,
      attachmentUrl,
    });
    res.status(201).json({ success: true, data: { complaint } });
  } catch (err) {
    next(err);
  }
});

router.get('/complaints', async (req, res, next) => {
  try {
    const complaints = await listComplaints({ userId: req.user._id, role: req.user.role });
    res.json({ success: true, data: { complaints } });
  } catch (err) {
    next(err);
  }
});

router.get('/complaints/:id', async (req, res, next) => {
  try {
    const complaint = await getComplaintById({
      userId: req.user._id,
      role: req.user.role,
      id: req.params.id,
    });
    res.json({ success: true, data: { complaint } });
  } catch (err) {
    next(err);
  }
});

router.patch('/complaints/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const complaint = await updateComplaintStatus({
      adminUserId: req.user._id,
      id: req.params.id,
      status: req.body.status,
      adminResponse: req.body.adminResponse,
    });
    res.json({ success: true, data: { complaint } });
  } catch (err) {
    next(err);
  }
});

// 4. Smart Lost & Found
router.post('/lost-found', optionalImageUpload('image'), async (req, res, next) => {
  try {
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : req.body.photoUrl || '';
    const data = await createLostFoundReport({
      userId: req.user._id,
      reportType: req.body.reportType,
      itemName: req.body.itemName,
      category: req.body.category,
      description: req.body.description,
      locationStationCode: req.body.locationStationCode,
      locationDetails: req.body.locationDetails,
      trainId: req.body.trainId || null,
      trainNumber: req.body.trainNumber,
      journeyDate: req.body.journeyDate,
      photoUrl,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/lost-found', async (req, res, next) => {
  try {
    const reports = await listLostFoundReports({
      reportType: req.query.reportType || '',
      stationCode: req.query.stationCode || '',
    });
    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
});

router.get('/lost-found/search', async (req, res, next) => {
  try {
    const reports = await listLostFoundReports({
      reportType: req.query.reportType || '',
      stationCode: req.query.stationCode || '',
      q: req.query.q || '',
    });
    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
});

router.post('/lost-found/:id/claim', async (req, res, next) => {
  try {
    const claim = await submitLostFoundClaim({
      userId: req.user._id,
      reportId: req.params.id,
      verificationDetails: req.body.verificationDetails,
    });
    res.status(201).json({ success: true, data: { claim } });
  } catch (err) {
    next(err);
  }
});

router.get('/lost-found/claims/my', async (req, res, next) => {
  try {
    const claims = await listMyClaims(req.user._id);
    res.json({ success: true, data: { claims } });
  } catch (err) {
    next(err);
  }
});

router.get('/lost-found/claims/all', requireAdmin, async (req, res, next) => {
  try {
    const claims = await listAllClaimsForAdmin();
    res.json({ success: true, data: { claims } });
  } catch (err) {
    next(err);
  }
});

router.patch('/lost-found/claims/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const claim = await reviewLostFoundClaim({
      adminUserId: req.user._id,
      claimId: req.params.id,
      status: req.body.status,
      adminNotes: req.body.adminNotes,
    });
    res.json({ success: true, data: { claim } });
  } catch (err) {
    next(err);
  }
});

// 5. Accessibility Assistance
router.get('/accessibility/stations-info', (req, res) => {
  res.json({ success: true, data: getStationAccessibilityDirectory() });
});

router.post('/accessibility', async (req, res, next) => {
  try {
    const requestDoc = await createAccessibilityRequest({
      userId: req.user._id,
      ...req.body,
    });
    res.status(201).json({ success: true, data: { request: requestDoc } });
  } catch (err) {
    next(err);
  }
});

router.get('/accessibility', async (req, res, next) => {
  try {
    const requests = await listAccessibilityRequests({
      userId: req.user._id,
      role: req.user.role,
    });
    res.json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
});

router.patch('/accessibility/:id/status', async (req, res, next) => {
  try {
    const requestDoc = await updateAccessibilityStatus({
      actorId: req.user._id,
      actorRole: req.user.role,
      id: req.params.id,
      status: req.body.status,
      assignedStaffName: req.body.assignedStaffName,
      staffNotes: req.body.staffNotes,
    });
    res.json({ success: true, data: { request: requestDoc } });
  } catch (err) {
    next(err);
  }
});

// 6. Emergency Assistance
router.get('/emergency/contacts', (req, res) => {
  res.json({ success: true, data: getEmergencyDirectory() });
});

router.post('/emergency', async (req, res, next) => {
  try {
    const requestDoc = await createEmergencyRequest({
      userId: req.user._id,
      ...req.body,
    });
    res.status(201).json({ success: true, data: { request: requestDoc } });
  } catch (err) {
    next(err);
  }
});

router.get('/emergency', async (req, res, next) => {
  try {
    const requests = await listEmergencyRequests({
      userId: req.user._id,
      role: req.user.role,
    });
    res.json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
});

router.patch('/emergency/:id/status', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const requestDoc = await updateEmergencyStatus({
      staffId: req.user._id,
      id: req.params.id,
      status: req.body.status,
      staffNotes: req.body.staffNotes,
    });
    res.json({ success: true, data: { request: requestDoc } });
  } catch (err) {
    next(err);
  }
});

// 7. Smart Travel Companion & Reminders
router.get('/travel-companion', async (req, res, next) => {
  try {
    const data = await getSmartTravelCompanion(req.user._id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/travel-companion/reminders', async (req, res, next) => {
  try {
    const reminders = await listReminders(req.user._id);
    res.json({ success: true, data: { reminders } });
  } catch (err) {
    next(err);
  }
});

router.post('/travel-companion/reminders', async (req, res, next) => {
  try {
    const reminder = await createReminder({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, data: { reminder } });
  } catch (err) {
    next(err);
  }
});

router.patch('/travel-companion/reminders/:id', async (req, res, next) => {
  try {
    const reminder = await toggleReminder(req.user._id, req.params.id, req.body?.isCompleted);
    res.json({ success: true, data: { reminder } });
  } catch (err) {
    next(err);
  }
});

export default router;
