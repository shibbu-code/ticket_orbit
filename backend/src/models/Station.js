import mongoose from 'mongoose';

const StationSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    zone: {
      type: String,
      default: 'CENTRAL',
    },
    platformsCount: {
      type: Number,
      default: 4,
    },
    isMajorHub: {
      type: Boolean,
      default: false,
    },
    coordinates: {
      lat: { type: Number, default: 0 },
      lng: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

StationSchema.index({ name: 'text', city: 'text', code: 'text' });

export const Station = mongoose.model('Station', StationSchema);
