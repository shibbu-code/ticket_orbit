import mongoose from 'mongoose';

const EmergencyRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, uppercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    pnr: { type: String, default: '' },
    trainNumber: { type: String, default: '' },
    stationCode: { type: String, uppercase: true, default: '' },
    issueCategory: {
      type: String,
      enum: ['MEDICAL', 'SECURITY', 'FIRE_HAZARD', 'HARASSMENT', 'STRANDED', 'OTHER'],
      required: true,
    },
    description: { type: String, required: true, trim: true, minlength: 8, maxlength: 1200 },
    status: {
      type: String,
      enum: ['Submitted', 'Acknowledged', 'Dispatched', 'Resolved'],
      default: 'Submitted',
    },
    staffNotes: { type: String, default: '' },
    auditLog: [
      {
        updatedAt: { type: Date, default: Date.now },
        status: String,
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        notes: String,
      },
    ],
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

EmergencyRequestSchema.index({ user: 1, createdAt: -1 });

export const EmergencyRequest = mongoose.model('EmergencyRequest', EmergencyRequestSchema);
