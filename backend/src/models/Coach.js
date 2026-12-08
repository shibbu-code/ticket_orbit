import mongoose from 'mongoose';

const CoachSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    coachCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    coachClass: {
      type: String,
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      required: true,
    },
    coachOrder: {
      type: Number,
      required: true,
    },
    totalSeats: {
      type: Number,
      required: true,
    },
    fareMultiplier: {
      type: Number,
      required: true,
      default: 1.0,
    },
  },
  { timestamps: true }
);

CoachSchema.index({ train: 1, coachCode: 1 }, { unique: true });
CoachSchema.index({ train: 1, coachClass: 1, coachOrder: 1 });

export const Coach = mongoose.model('Coach', CoachSchema);
