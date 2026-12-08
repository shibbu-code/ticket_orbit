import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  getPaymentsForBooking,
  processSimulatedPayment,
} from '../services/payment.service.js';

const router = Router();

router.use(protect);

router.post('/process', async (req, res, next) => {
  try {
    const result = await processSimulatedPayment({
      userId: req.user._id,
      bookingId: req.body.bookingId,
      method: req.body.method || 'UPI',
      simulationScenario: req.body.simulationScenario || 'SUCCESS',
      idempotencyKey: req.body.idempotencyKey || null,
      strictRequestedSeats: Boolean(req.body.strictRequestedSeats),
      allowWaitlist: req.body.allowWaitlist !== false,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/booking/:bookingId', async (req, res, next) => {
  try {
    const payments = await getPaymentsForBooking(req.user._id, req.params.bookingId);
    res.json({ success: true, data: { payments } });
  } catch (err) {
    next(err);
  }
});

export default router;
