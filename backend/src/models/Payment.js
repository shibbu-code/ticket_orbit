import mongoose from 'mongoose';

const PaymentSchema = new mongoose.Schema(
  {
    transactionRef: {
      type: String,
      required: true,
      unique: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      unique: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    method: {
      type: String,
      enum: ['CARD', 'UPI', 'NETBANKING', 'WALLET'],
      default: 'UPI',
    },
    simulationScenario: {
      type: String,
      enum: ['SUCCESS', 'FAIL'],
      default: 'SUCCESS',
    },
    status: {
      type: String,
      enum: ['INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED'],
      default: 'INITIATED',
    },
    failureReason: { type: String, default: '' },
    refundRef: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PaymentSchema.index({ booking: 1, status: 1 });

export const Payment = mongoose.model('Payment', PaymentSchema);
