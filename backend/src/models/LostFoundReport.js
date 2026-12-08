import mongoose from 'mongoose';

const LostFoundReportSchema = new mongoose.Schema(
  {
    reportId: { type: String, required: true, unique: true, uppercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportType: {
      type: String,
      enum: ['LOST', 'FOUND'],
      required: true,
    },
    itemName: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['ELECTRONICS', 'LUGGAGE', 'DOCUMENTS', 'WALLET_JEWELRY', 'CLOTHING', 'OTHER'],
      default: 'OTHER',
    },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    locationStationCode: { type: String, required: true, uppercase: true },
    locationDetails: { type: String, default: '', maxlength: 300 },
    train: { type: mongoose.Schema.Types.ObjectId, ref: 'Train', default: null },
    trainNumber: { type: String, default: '' },
    journeyDate: { type: String, default: '' },
    photoUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['OPEN', 'MATCH_FOUND', 'CLAIMED', 'RETURNED', 'CLOSED'],
      default: 'OPEN',
    },
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

LostFoundReportSchema.index({ reportType: 1, locationStationCode: 1, status: 1 });
LostFoundReportSchema.index({ itemName: 'text', description: 'text' });

export const LostFoundReport = mongoose.model('LostFoundReport', LostFoundReportSchema);
