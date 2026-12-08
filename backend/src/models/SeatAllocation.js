import mongoose from 'mongoose';

const SeatAllocationSchema = new mongoose.Schema(
  {
    train: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Train',
      required: true,
    },
    journeyDate: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    coach: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coach',
      required: true,
    },
    seat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      required: true,
    },
    coachClass: {
      type: String,
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      required: true,
    },
    coachCode: { type: String, required: true },
    seatNumber: { type: Number, required: true },
    seatLabel: { type: String, required: true },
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
    passengerName: { type: String, required: true },
    passengerIndex: { type: Number, required: true, default: 0 },
    fromIndex: { type: Number, required: true, min: 0 },
    toIndex: { type: Number, required: true, min: 1 },
    fromStationCode: { type: String, required: true },
    toStationCode: { type: String, required: true },
    /**
     * Atomic segment lock keys: ["<seatId>_<journeyDate>_<segIndex>", ...]
     * Populated only while status === 'ACTIVE'. Cleared upon RELEASED/UPGRADED.
     * Paired with the unique partial index below, MongoDB guarantees at the
     * storage layer that two ACTIVE bookings can NEVER occupy an overlapping leg.
     */
    activeSegmentKeys: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'RELEASED', 'UPGRADED'],
      default: 'ACTIVE',
    },
    allocationSource: {
      type: String,
      enum: ['DIRECT', 'MID_JOURNEY', 'GROUP', 'WAITLIST_PROMOTION', 'UPGRADE'],
      default: 'DIRECT',
    },
    allocatedAt: { type: Date, default: Date.now },
    releasedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

SeatAllocationSchema.index(
  { activeSegmentKeys: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'ACTIVE' },
  }
);

SeatAllocationSchema.index({ train: 1, journeyDate: 1, status: 1, fromIndex: 1, toIndex: 1 });
SeatAllocationSchema.index({ seat: 1, journeyDate: 1, status: 1 });
SeatAllocationSchema.index({ booking: 1 });

export const SeatAllocation = mongoose.model('SeatAllocation', SeatAllocationSchema);
