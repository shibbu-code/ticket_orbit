import { Router } from 'express';
import { protect, requireAdmin } from '../middleware/auth.middleware.js';
import {
  forecastAvailability,
  getAdminModelMetrics,
  getHistoricalAnalytics,
  predictPassengerDemand,
  predictTicketConfirmation,
  predictWaitlistMovement,
  recommendTravelOptions,
  triggerModelRetrain,
} from '../services/ai.service.js';

const router = Router();

router.use(protect);

router.post('/predict/confirmation', async (req, res, next) => {
  try {
    const data = await predictTicketConfirmation({
      userId: req.user._id,
      bookingId: req.body.bookingId || null,
      trainNumber: req.body.trainNumber,
      journeyDate: req.body.journeyDate,
      sourceStation: req.body.sourceStation,
      destinationStation: req.body.destinationStation,
      bookingClass: req.body.bookingClass,
      currentWlPosition: req.body.currentWlPosition,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/predict/waitlist-trend', async (req, res, next) => {
  try {
    const data = await predictWaitlistMovement({
      userId: req.user._id,
      bookingId: req.body.bookingId || null,
      trainNumber: req.body.trainNumber,
      journeyDate: req.body.journeyDate,
      sourceStation: req.body.sourceStation,
      destinationStation: req.body.destinationStation,
      bookingClass: req.body.bookingClass,
      currentWlPosition: req.body.currentWlPosition,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/predict/demand', async (req, res, next) => {
  try {
    const data = await predictPassengerDemand({
      userId: req.user._id,
      trainNumber: req.body.trainNumber,
      sourceStation: req.body.sourceStation,
      destinationStation: req.body.destinationStation,
      startDate: req.body.startDate,
      daysAhead: req.body.daysAhead || 7,
      bookingClass: req.body.bookingClass || '3A',
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/predict/availability-forecast', async (req, res, next) => {
  try {
    const data = await forecastAvailability({
      userId: req.user._id,
      trainNumber: req.body.trainNumber,
      sourceStation: req.body.sourceStation,
      destinationStation: req.body.destinationStation,
      bookingClass: req.body.bookingClass || '3A',
      startDate: req.body.startDate,
      daysAhead: req.body.daysAhead || 7,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/recommendations', async (req, res, next) => {
  try {
    const data = await recommendTravelOptions({
      userId: req.user._id,
      sourceStation: req.body.sourceStation,
      destinationStation: req.body.destinationStation,
      journeyDate: req.body.journeyDate,
      budget: req.body.budget,
      preferredClass: req.body.preferredClass,
      maxDurationMinutes: req.body.maxDurationMinutes,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/analytics/historical', async (req, res, next) => {
  try {
    const data = await getHistoricalAnalytics({
      trainNumber: req.query.trainNumber || null,
      bookingClass: req.query.bookingClass || null,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Admin AI Analytics & Model Performance endpoints
router.get('/admin/model-metrics', requireAdmin, async (req, res, next) => {
  try {
    const data = await getAdminModelMetrics();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/retrain', requireAdmin, async (req, res, next) => {
  try {
    const data = await triggerModelRetrain();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
