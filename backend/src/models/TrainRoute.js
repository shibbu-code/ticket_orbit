import mongoose from 'mongoose';

const RouteStopSchema = new mongoose.Schema(
  {
    station: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: true,
    },
    stationCode: {
      type: String,
      required: true,
      uppercase: true,
    },
    stationName: {
      type: String,
      required: true,
    },
    stopOrder: {
      type: Number,
      required: true,
      min: 0,
    },
    arrivalTime: {
      type: String, // "HH:mm" or null for origin
      default: null,
    },
    departureTime: {
      type: String, // "HH:mm" or null for destination
      default: null,
    },
    dayOffset: {
      type: Number,
      default: 0,
    },
    distanceKm: {
      type: Number,
      required: true,
      min: 0,
    },
    platform: {
      type: Number,
      default: 1,
    },
  },
  { _id: false }
);

const TrainRouteSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
      unique: true,
    },
    stops: {
      type: [RouteStopSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2,
        message: 'A train route must have at least 2 stops.',
      },
    },
  },
  { timestamps: true }
);

TrainRouteSchema.index({ 'stops.stationCode': 1 });
TrainRouteSchema.index({ 'stops.station': 1 });

export const TrainRoute = mongoose.model('TrainRoute', TrainRouteSchema);
