import mongoose from 'mongoose';

const StopStatusSchema = new mongoose.Schema(
  {
    stationCode: { type: String, required: true, uppercase: true },
    stationName: { type: String, required: true },
    stopOrder: { type: Number, required: true },
    scheduledArrival: { type: String, default: null },
    estimatedArrival: { type: String, default: null },
    scheduledDeparture: { type: String, default: null },
    estimatedDeparture: { type: String, default: null },
    delayMinutes: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['UPCOMING', 'ARRIVED', 'DEPARTED', 'DELAYED', 'CANCELLED'],
      default: 'UPCOMING',
    },
    platform: { type: Number, default: 1 },
  },
  { _id: false }
);

const TrainStatusSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    trainNumber: { type: String, required: true },
    journeyDate: { type: String, required: true }, // YYYY-MM-DD
    runningState: {
      type: String,
      enum: ['ON_TIME', 'DELAYED', 'CANCELLED', 'DIVERTED', 'COMPLETED'],
      default: 'ON_TIME',
    },
    delayMinutes: { type: Number, default: 0, min: 0 },
    currentStationCode: { type: String, default: '' },
    currentStationName: { type: String, default: '' },
    nextStationCode: { type: String, default: '' },
    delayReason: { type: String, default: '' },
    stopsStatus: [StopStatusSchema],
    statusHistory: [
      {
        updatedAt: { type: Date, default: Date.now },
        runningState: String,
        delayMinutes: Number,
        currentStationCode: String,
        message: String,
      },
    ],
    isSimulated: { type: Boolean, default: true },
    dataSourceLabel: {
      type: String,
      default: 'Simulated Telemetry (Demo Prototype — Not Official Railway Data)',
    },
    lastUpdatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

TrainStatusSchema.index({ train: 1, journeyDate: 1 }, { unique: true });

export const TrainStatus = mongoose.model('TrainStatus', TrainStatusSchema);
