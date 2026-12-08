import mongoose from 'mongoose';

const SeatSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    coach: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coach',
      required: true,
    },
    coachCode: {
      type: String,
      required: true,
      uppercase: true,
    },
    coachClass: {
      type: String,
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      required: true,
    },
    seatNumber: {
      type: Number,
      required: true,
    },
    seatLabel: {
      type: String,
      required: true,
    },
    berthType: {
      type: String,
      enum: ['LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS', 'MS'],
      required: true,
    },
    bayNumber: {
      type: Number,
      required: true,
      default: 1,
    },
    isWindow: {
      type: Boolean,
      default: false,
    },
    isAccessible: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

SeatSchema.index({ coach: 1, seatNumber: 1 }, { unique: true });
SeatSchema.index({ train: 1, coachClass: 1, bayNumber: 1, seatNumber: 1 });

export const Seat = mongoose.model('Seat', SeatSchema);
