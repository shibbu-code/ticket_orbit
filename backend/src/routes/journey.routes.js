import { Router } from 'express';
import { protect, requireStaffOrAdmin } from '../middleware/auth.middleware.js';
import {
  getOrInitTrainStatus,
  getTrainStatusHistory,
  simulateTrainStatusUpdate,
} from '../services/journey/trainStatus.service.js';
import {
  createJourneyConnection,
  getConnectionById,
  listUserConnections,
} from '../services/journey/connectionProtection.service.js';
import {
  getCoachFinderData,
  getOrInitPlatformInfo,
} from '../services/journey/platformCoach.service.js';
import {
  getOrCreateBoardingPass,
  getVerificationHistory,
  verifyBoardingQR,
} from '../services/journey/boardingVerification.service.js';
import { getTrainLiveOccupancy } from '../services/journey/occupancy.service.js';
import {
  createAndBroadcastInterruption,
  getInterruptionDetails,
  listInterruptions,
} from '../services/journey/interruption.service.js';
import { findAlternativeTrains } from '../services/journey/alternativeTrains.service.js';
import {
  getUserNotifications,
  markNotificationRead,
} from '../services/notification.service.js';
import { Train } from '../models/Train.js';

const router = Router();

router.use(protect);

// Convenience train list for dropdowns
router.get('/trains', async (req, res, next) => {
  try {
    const trains = await Train.find({ isActive: true }).sort({ trainNumber: 1 }).lean();
    res.json({ success: true, data: { trains } });
  } catch (err) {
    next(err);
  }
});

// 1. Train Status & Delay Simulation
router.get('/train-status/:trainId', async (req, res, next) => {
  try {
    const date = req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const status = await getOrInitTrainStatus(req.params.trainId, date);
    res.json({ success: true, data: { status } });
  } catch (err) {
    next(err);
  }
});

router.get('/train-status/:trainId/history', async (req, res, next) => {
  try {
    const date = req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const data = await getTrainStatusHistory(req.params.trainId, date);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/train-status/:trainId/simulate', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const date = req.body.journeyDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const status = await simulateTrainStatusUpdate({
      trainId: req.params.trainId,
      journeyDate: date,
      delayMinutes: req.body.delayMinutes || 0,
      runningState: req.body.runningState || null,
      currentStationCode: req.body.currentStationCode || null,
      delayReason: req.body.delayReason || '',
      platformOverride: req.body.platformOverride || null,
    });
    res.json({ success: true, data: { status } });
  } catch (err) {
    next(err);
  }
});

// 2. Connecting Journey Protection
router.post('/connections', async (req, res, next) => {
  try {
    const connection = await createJourneyConnection({
      userId: req.user._id,
      ...req.body,
    });
    res.status(201).json({ success: true, data: { connection } });
  } catch (err) {
    next(err);
  }
});

router.get('/connections', async (req, res, next) => {
  try {
    const connections = await listUserConnections(req.user._id);
    res.json({ success: true, data: { connections } });
  } catch (err) {
    next(err);
  }
});

router.get('/connections/:id', async (req, res, next) => {
  try {
    const data = await getConnectionById(req.user._id, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 3. Platform & Coach Finder
router.get('/platform/:trainId', async (req, res, next) => {
  try {
    const data = await getOrInitPlatformInfo(req.params.trainId, req.query.stationCode || null);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/coaches/:trainId', async (req, res, next) => {
  try {
    const data = await getCoachFinderData({
      trainId: req.params.trainId,
      stationCode: req.query.stationCode || null,
      bookingId: req.query.bookingId || null,
      userId: req.user._id,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 4. QR Boarding Pass & Staff Verification
router.get('/boarding-pass/:bookingId', async (req, res, next) => {
  try {
    const data = await getOrCreateBoardingPass({
      userId: req.user._id,
      bookingId: req.params.bookingId,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-boarding', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const result = await verifyBoardingQR({
      qrToken: req.body.qrToken,
      staffUserId: req.user._id,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/verifications/history', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const history = await getVerificationHistory();
    res.json({ success: true, data: { history } });
  } catch (err) {
    next(err);
  }
});

// 5. Real-Time Train Occupancy
router.get('/occupancy/:trainId', async (req, res, next) => {
  try {
    const date = req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const occupancy = await getTrainLiveOccupancy({
      trainId: req.params.trainId,
      journeyDate: date,
    });
    res.json({ success: true, data: occupancy });
  } catch (err) {
    next(err);
  }
});

router.get('/occupancy/:trainId/coaches', async (req, res, next) => {
  try {
    const date = req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const occupancy = await getTrainLiveOccupancy({
      trainId: req.params.trainId,
      journeyDate: date,
    });
    res.json({
      success: true,
      data: {
        train: occupancy.train,
        journeyDate: occupancy.journeyDate,
        coachOccupancy: occupancy.coachOccupancy,
        inventoryCategory: occupancy.inventoryCategory,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 6. Journey Interruptions
router.get('/interruptions', async (req, res, next) => {
  try {
    const interruptions = await listInterruptions({
      userId: req.user._id,
      role: req.user.role,
    });
    res.json({ success: true, data: { interruptions } });
  } catch (err) {
    next(err);
  }
});

router.post('/interruptions', requireStaffOrAdmin, async (req, res, next) => {
  try {
    const interruption = await createAndBroadcastInterruption(req.body);
    res.status(201).json({ success: true, data: { interruption } });
  } catch (err) {
    next(err);
  }
});

router.get('/interruptions/:id', async (req, res, next) => {
  try {
    const data = await getInterruptionDetails(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 7. Alternative Trains
router.get('/alternatives', async (req, res, next) => {
  try {
    const data = await findAlternativeTrains({
      fromCode: req.query.from,
      toCode: req.query.to,
      journeyDate: req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      sortBy: req.query.sortBy || 'earliest_departure',
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// 8. Journey Notifications (unified with Part 1 Notification collection)
router.get('/notifications', async (req, res, next) => {
  try {
    const data = await getUserNotifications(req.user._id, { limit: 50 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const notification = await markNotificationRead(req.user._id, req.params.id);
    res.json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
});

export default router;
