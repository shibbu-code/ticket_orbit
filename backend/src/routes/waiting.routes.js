import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  getTrainWaitingSummary,
  getUserWaitingQueue,
} from '../services/waitingQueue.service.js';

const router = Router();

router.get('/train', async (req, res, next) => {
  try {
    const { trainId, date, coachClass } = req.query;
    const queue = await getTrainWaitingSummary({
      trainId,
      journeyDate: date,
      coachClass,
    });
    res.json({ success: true, data: { queue } });
  } catch (err) {
    next(err);
  }
});

router.get('/my', protect, async (req, res, next) => {
  try {
    const entries = await getUserWaitingQueue(req.user._id);
    res.json({ success: true, data: { entries } });
  } catch (err) {
    next(err);
  }
});

export default router;
