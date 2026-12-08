import mongoose from 'mongoose';

const ExpenseBreakdownSchema = new mongoose.Schema(
  {
    ticket: { type: Number, default: 0, min: 0 },
    food: { type: Number, default: 0, min: 0 },
    hotel: { type: Number, default: 0, min: 0 },
    localTransport: { type: Number, default: 0, min: 0 },
    other: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const TravelExpenseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    sourceCode: { type: String, required: true, uppercase: true, trim: true },
    destinationCode: { type: String, required: true, uppercase: true, trim: true },
    journeyDate: { type: String, required: true },
    passengersCount: { type: Number, required: true, min: 1, max: 20, default: 1 },
    estimated: { type: ExpenseBreakdownSchema, default: () => ({}) },
    actual: { type: ExpenseBreakdownSchema, default: () => ({}) },
    totalEstimated: { type: Number, required: true, min: 0 },
    totalActual: { type: Number, default: 0, min: 0 },
    perPassengerShare: { type: Number, required: true, min: 0 },
    budgetLimit: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '', maxlength: 500 },
    isEstimate: { type: Boolean, default: true },
  },
  { timestamps: true }
);

TravelExpenseSchema.index({ user: 1, createdAt: -1 });

export const TravelExpense = mongoose.model('TravelExpense', TravelExpenseSchema);
