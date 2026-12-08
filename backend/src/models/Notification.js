import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'BOOKING',
        'WAITLIST_PROMOTED',
        'CANCELLATION',
        'UPGRADE_OFFER',
        'PAYMENT',
        'SYSTEM',
        'TRAIN_DELAY',
        'PLATFORM_UPDATE',
        'CONNECTION_ALERT',
        'INTERRUPTION',
        'BOARDING_VERIFIED',
        'FOOD_ORDER',
        'COMPLAINT_UPDATE',
        'LOST_FOUND',
        'ACCESSIBILITY',
        'EMERGENCY',
        'REMINDER',
      ],
      default: 'SYSTEM',
    },
    relatedBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    pnr: { type: String, default: '' },
    isRead: { type: Boolean, default: false },
    actionUrl: { type: String, default: '' },
    channels: {
      inApp: { type: Boolean, default: true },
      socket: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ user: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', NotificationSchema);
