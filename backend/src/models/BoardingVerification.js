import mongoose from 'mongoose';

const BoardingVerificationSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    pnr: { type: String, required: true, uppercase: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    journeyDate: { type: String, required: true },
    /**
     * SHA-256 hash of the HMAC-signed opaque QR token.
     * No PII (names, emails, phones, ID numbers) is stored in the QR payload itself.
     */
    qrTokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    qrToken: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['ISSUED', 'VERIFIED', 'REVOKED'],
      default: 'ISSUED',
    },
    verifiedAt: { type: Date, default: null },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verificationHistory: [
      {
        attemptedAt: { type: Date, default: Date.now },
        outcome: { type: String, enum: ['VERIFIED', 'DUPLICATE_REJECTED', 'INVALID', 'REVOKED'] },
        staffUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        notes: { type: String, default: '' },
      },
    ],
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

BoardingVerificationSchema.index({ train: 1, journeyDate: 1 });

export const BoardingVerification = mongoose.model(
  'BoardingVerification',
  BoardingVerificationSchema
);
