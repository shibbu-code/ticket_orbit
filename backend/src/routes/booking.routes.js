import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  createAndConfirmAtomicBooking,
  createBookingDraft,
  getBookingDetails,
  getPassengerDashboardSummary,
  getUserBookings,
} from '../services/booking.service.js';
import { cancelBooking } from '../services/cancellation.service.js';
import { findGroupSeatCombinations } from '../services/groupBooking.service.js';

const router = Router();

router.use(protect);

router.get('/dashboard', async (req, res, next) => {
  try {
    const summary = await getPassengerDashboardSummary(req.user._id);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const bookings = await getUserBookings(req.user._id, { status: req.query.status });
    res.json({ success: true, data: { bookings } });
  } catch (err) {
    next(err);
  }
});

router.post('/group/suggest', async (req, res, next) => {
  try {
    const { trainId, journeyDate, fromCode, toCode, coachClass, groupSize } = req.body;
    const suggestions = await findGroupSeatCombinations({
      trainId,
      journeyDate,
      fromCode,
      toCode,
      coachClass,
      groupSize,
    });
    res.json({ success: true, data: suggestions });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const booking = await createBookingDraft({
      ...req.body,
      userId: req.user._id,
    });
    res.status(201).json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
});

router.post('/instant', async (req, res, next) => {
  try {
    const result = await createAndConfirmAtomicBooking({
      ...req.body,
      userId: req.user._id,
    });
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/:bookingId', async (req, res, next) => {
  try {
    const details = await getBookingDetails(req.user._id, req.params.bookingId);
    res.json({ success: true, data: details });
  } catch (err) {
    next(err);
  }
});

router.post('/:bookingId/cancel', async (req, res, next) => {
  try {
    const result = await cancelBooking({
      userId: req.user._id,
      bookingId: req.params.bookingId,
      reason: req.body?.reason || 'Cancelled by passenger',
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
