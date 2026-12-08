import mongoose from 'mongoose';

const JourneyInterruptionSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    trainNumber: { type: String, required: true },
    trainName: { type: String, required: true },
    journeyDate: { type: String, required: true },
    interruptionType: {
      type: String,
      enum: [
        'TRAIN_DELAY',
        'TRAIN_CANCELLED',
        'MISSED_CONNECTION',
        'ROUTE_INTERRUPTION',
        'SCHEDULE_CHANGE',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
    },
    reason: { type: String, required: true },
    affectedStationCodes: { type: [String], default: [] },
    delayMinutes: { type: Number, default: 0 },
    revisedEstimatedArrival: { type: String, default: '' },
    affectedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    affectedBookingsCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['ACTIVE', 'RESOLVED'],
      default: 'ACTIVE',
    },
    history: [
      {
        timestamp: { type: Date, default: Date.now },
        action: String,
        notes: String,
      },
    ],
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

JourneyInterruptionSchema.index({ train: 1, journeyDate: 1, status: 1 });
JourneyInterruptionSchema.index({ affectedUserIds: 1, createdAt: -1 });

export const JourneyInterruption = mongoose.model(
  'JourneyInterruption',
  JourneyInterruptionSchema
);
