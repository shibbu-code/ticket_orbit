import mongoose from 'mongoose';

const ComplaintSchema = new mongoose.Schema(
  {
    complaintId: { type: String, required: true, unique: true, uppercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    pnr: { type: String, default: '' },
    trainNumber: { type: String, default: '' },
    category: {
      type: String,
      enum: [
        'Train Delay',
        'Cleanliness',
        'Food Quality',
        'Staff Behaviour',
        'Seat or Coach Issue',
        'Booking Issue',
        'Other',
      ],
      required: true,
    },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
    attachmentUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'],
      default: 'Submitted',
    },
    adminResponse: { type: String, default: '' },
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

ComplaintSchema.index({ user: 1, createdAt: -1 });

export const Complaint = mongoose.model('Complaint', ComplaintSchema);
