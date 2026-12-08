import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  getUserUpgradeDashboard,
  registerUpgradePreference,
  respondToUpgradeOffer,
} from '../services/upgrade.service.js';

const router = Router();

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const bookings = await getUserUpgradeDashboard(req.user._id);
    res.json({ success: true, data: { bookings } });
  } catch (err) {
    next(err);
  }
});

router.post('/:bookingId/preference', async (req, res, next) => {
  try {
    const booking = await registerUpgradePreference({
      userId: req.user._id,
      bookingId: req.params.bookingId,
      optedIn: req.body.optedIn,
      targetClasses: req.body.targetClasses || [],
    });
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
});

router.post('/:bookingId/respond', async (req, res, next) => {
  try {
    const result = await respondToUpgradeOffer({
      userId: req.user._id,
      bookingId: req.params.bookingId,
      action: req.body.action,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
