import mongoose from 'mongoose';

const TrainSchema = new mongoose.Schema(
  {
    trainNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['EXPRESS', 'SUPERFAST', 'SHATABDI', 'RAJDHANI', 'INTERCITY'],
      default: 'SUPERFAST',
    },
    runningDays: {
      type: [String],
      enum: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
      default: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    },
    baseFarePerKm: {
      type: Number,
      required: true,
      default: 1.25,
    },
    classes: {
      type: [String],
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      default: ['1A', '2A', '3A', 'SL'],
    },
    amenities: {
      type: [String],
      default: ['Wi-Fi', 'Charging Ports', 'GPS Tracking', 'Pantry'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Hooks for Part 2 (AI demand/delay) & Part 3 (real-time GPS telemetry)
    partMeta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

export const Train = mongoose.model('Train', TrainSchema);
