import mongoose from 'mongoose';

const PredictionLogSchema = new mongoose.Schema(
  {
    predictionType: {
      type: String,
      enum: [
        'CONFIRMATION_PROBABILITY',
        'WAITLIST_TREND',
        'PASSENGER_DEMAND',
        'AVAILABILITY_FORECAST',
        'TRAVEL_RECOMMENDATION',
      ],
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    trainNumber: { type: String, default: '' },
    sourceStation: { type: String, uppercase: true, default: '' },
    destinationStation: { type: String, uppercase: true, default: '' },
    bookingClass: { type: String, uppercase: true, default: '' },
    journeyDate: { type: String, default: '' },
    inputSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    outputSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    modelUsed: { type: String, default: '' },
    modelVersion: { type: String, default: '' },
    latencyMs: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['SUCCESS', 'ERROR'],
      default: 'SUCCESS',
    },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

PredictionLogSchema.index({ createdAt: -1 });
PredictionLogSchema.index({ user: 1, predictionType: 1, createdAt: -1 });

export const PredictionLog = mongoose.model('PredictionLog', PredictionLogSchema);
