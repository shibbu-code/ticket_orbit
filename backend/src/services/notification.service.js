import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { emitPassengerNotification, emitToUser } from '../config/socket.js';
import { sendPushNotification } from '../config/firebase.js';

export async function createAndEmitNotification({
  userId,
  title,
  message,
  type = 'SYSTEM',
  relatedBooking = null,
  pnr = '',
  actionUrl = '',
}) {
  const user = await User.findById(userId).select('fcmToken preferences').lean();
  const pushAllowed = user?.preferences?.notificationsEnabled !== false && Boolean(user?.fcmToken);

  let pushSent = false;
  if (pushAllowed) {
    const pushRes = await sendPushNotification({
      token: user.fcmToken,
      title,
      body: message,
      data: { type, pnr, actionUrl },
    });
    pushSent = pushRes.sent;
  }

  const notification = await Notification.create({
    user: userId,
    title,
    message,
    type,
    relatedBooking,
    pnr,
    actionUrl,
    channels: {
      inApp: true,
      socket: true,
      push: pushSent,
    },
  });

  emitToUser(userId, 'notification:new', notification);
  emitPassengerNotification(userId, notification);
  return notification;
}

export async function getUserNotifications(userId, { limit = 30 } = {}) {
  const notifications = await Notification.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  const unreadCount = await Notification.countDocuments({ user: userId, isRead: false });
  return { notifications, unreadCount };
}

export async function markNotificationRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: true } },
    { new: true }
  );
  return updated;
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany({ user: userId, isRead: false }, { $set: { isRead: true } });
  return { success: true };
}
