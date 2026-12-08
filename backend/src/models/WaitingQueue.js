import mongoose from 'mongoose';

const WaitingQueueSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    journeyDate: {
      type: String,
      required: true,
    },
    coachClass: {
      type: String,
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      required: true,
    },
    fromIndex: { type: Number, required: true },
    toIndex: { type: Number, required: true },
    fromStationCode: { type: String, required: true },
    toStationCode: { type: String, required: true },
    passengersCount: { type: Number, required: true, min: 1 },
    queueNumber: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['WAITING', 'PROMOTED', 'CANCELLED', 'EXPIRED'],
      default: 'WAITING',
    },
    eligibleForPromotion: { type: Boolean, default: false },
    promotedAt: { type: Date, default: null },
    promotedSeats: { type: [String], default: [] },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

WaitingQueueSchema.index({ train: 1, journeyDate: 1, coachClass: 1, status: 1, queueNumber: 1 });
WaitingQueueSchema.index({ user: 1, status: 1 });

export const WaitingQueue = mongoose.model('WaitingQueue', WaitingQueueSchema);
