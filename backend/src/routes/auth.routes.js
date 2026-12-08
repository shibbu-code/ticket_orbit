import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  getUserProfile,
  loginUser,
  registerUser,
  updateUserProfile,
} from '../services/auth.service.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const result = await registerUser(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', protect, (req, res) => {
  // JWT is stateless; client drops token. Endpoint provided for audit/session hooks.
  res.json({ success: true, message: 'Logged out successfully.' });
});

router.get('/profile', protect, async (req, res, next) => {
  try {
    const user = await getUserProfile(req.user._id);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', protect, async (req, res, next) => {
  try {
    const user = await updateUserProfile(req.user._id, req.body);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
});

export default router;
