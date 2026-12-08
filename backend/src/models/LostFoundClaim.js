import mongoose from 'mongoose';

const LostFoundClaimSchema = new mongoose.Schema(
  {
    claimId: { type: String, required: true, unique: true, uppercase: true },
    report: { type: mongoose.Schema.Types.ObjectId, ref: 'LostFoundReport', required: true },
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verificationDetails: { type: String, required: true, trim: true, minlength: 8, maxlength: 1000 },
    status: {
      type: String,
      enum: ['Pending', 'Under Verification', 'Approved', 'Rejected', 'Returned'],
      default: 'Pending',
    },
    adminNotes: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    auditLog: [
      {
        updatedAt: { type: Date, default: Date.now },
        status: String,
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        notes: String,
      },
    ],
  },
  { timestamps: true }
);

LostFoundClaimSchema.index({ claimant: 1, createdAt: -1 });
LostFoundClaimSchema.index({ report: 1, claimant: 1 });

export const LostFoundClaim = mongoose.model('LostFoundClaim', LostFoundClaimSchema);
