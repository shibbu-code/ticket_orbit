import mongoose from 'mongoose';

const JourneyConnectionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    firstLeg: {
      booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
      train: { type: mongoose.Schema.Types.ObjectId, ref: 'Train', required: true },
      trainNumber: { type: String, required: true },
      trainName: { type: String, required: true },
      journeyDate: { type: String, required: true },
      fromCode: { type: String, required: true, uppercase: true },
      toCode: { type: String, required: true, uppercase: true },
      scheduledArrival: { type: String, required: true },
      estimatedArrival: { type: String, required: true },
    },
    secondLeg: {
      booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
      train: { type: mongoose.Schema.Types.ObjectId, ref: 'Train', required: true },
      trainNumber: { type: String, required: true },
      trainName: { type: String, required: true },
      journeyDate: { type: String, required: true },
      fromCode: { type: String, required: true, uppercase: true },
      toCode: { type: String, required: true, uppercase: true },
      scheduledDeparture: { type: String, required: true },
      estimatedDeparture: { type: String, required: true },
    },
    transferStationCode: { type: String, required: true, uppercase: true },
    scheduledTransferMinutes: { type: Number, required: true },
    estimatedTransferMinutes: { type: Number, required: true },
    riskLevel: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'LOW',
    },
    alertMessage: { type: String, default: '' },
    alertSent: { type: Boolean, default: false },
    lastEvaluatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

JourneyConnectionSchema.index({ user: 1, createdAt: -1 });
JourneyConnectionSchema.index({ 'firstLeg.train': 1, 'firstLeg.journeyDate': 1 });

export const JourneyConnection = mongoose.model('JourneyConnection', JourneyConnectionSchema);
