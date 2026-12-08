import mongoose from 'mongoose';

const AccessibilityRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, uppercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    pnr: { type: String, default: '' },
    stationCode: { type: String, required: true, uppercase: true },
    stationName: { type: String, default: '' },
    journeyDate: { type: String, required: true },
    assistanceTypes: {
      type: [String],
      enum: [
        'WHEELCHAIR',
        'STATION_NAVIGATION',
        'BOARDING',
        'ELDERLY_SUPPORT',
        'DISABILITY_SUPPORT',
      ],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Select at least one assistance option.',
      },
    },
    notes: { type: String, default: '', maxlength: 800 },
    status: {
      type: String,
      enum: ['Requested', 'Accepted', 'Assigned', 'In Progress', 'Completed', 'Cancelled'],
      default: 'Requested',
    },
    assignedStaffName: { type: String, default: '' },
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

AccessibilityRequestSchema.index({ user: 1, createdAt: -1 });

export const AccessibilityRequest = mongoose.model(
  'AccessibilityRequest',
  AccessibilityRequestSchema
);
