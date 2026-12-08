import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  getUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';

const router = Router();

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const data = await getUserNotifications(req.user._id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    const data = await markAllNotificationsRead(req.user._id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/:notificationId/read', async (req, res, next) => {
  try {
    const notification = await markNotificationRead(req.user._id, req.params.notificationId);
    res.json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
});

export default router;
