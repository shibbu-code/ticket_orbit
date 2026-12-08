import mongoose from 'mongoose';

const CoachPositionSchema = new mongoose.Schema(
  {
    coachCode: { type: String, required: true, uppercase: true },
    coachClass: { type: String, required: true, uppercase: true },
    positionFromEngine: { type: Number, required: true },
    distanceMetersFromFront: { type: Number, required: true },
  },
  { _id: false }
);

const PlatformInformationSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    trainNumber: { type: String, required: true },
    stationCode: { type: String, required: true, uppercase: true },
    stationName: { type: String, required: true },
    platformNumber: { type: Number, required: true, min: 1 },
    coachSequence: { type: [String], required: true }, // e.g. ['ENG', 'S1', 'S2', 'B1', 'B2', 'A1']
    coachPositions: [CoachPositionSchema],
    boardingNotes: { type: String, default: '' },
    isSimulated: { type: Boolean, default: true },
    dataSourceLabel: {
      type: String,
      default: 'Simulated Platform & Rake Sequence (Demo Data)',
    },
    lastUpdatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

PlatformInformationSchema.index({ train: 1, stationCode: 1 }, { unique: true });

export const PlatformInformation = mongoose.model('PlatformInformation', PlatformInformationSchema);
