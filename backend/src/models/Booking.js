import mongoose from 'mongoose';

const PassengerSubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 1, max: 120 },
    gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'], required: true },
    berthPreference: {
      type: String,
      enum: ['ANY', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS', 'MS'],
      default: 'ANY',
    },
    assignedSeat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      default: null,
    },
    assignedCoachCode: { type: String, default: null },
    assignedSeatNumber: { type: Number, default: null },
    assignedSeatLabel: { type: String, default: null },
    assignedBerthType: { type: String, default: null },
    allocationStatus: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'WAITING', 'CANCELLED'],
      default: 'PENDING',
    },
  },
  { _id: true }
);

const BookingSchema = new mongoose.Schema(
  {
    pnr: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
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
    journeyDate: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    fromStation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: true,
    },
    toStation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: true,
    },
    fromStationCode: { type: String, required: true, uppercase: true },
    toStationCode: { type: String, required: true, uppercase: true },
    fromStationName: { type: String, required: true },
    toStationName: { type: String, required: true },
    fromIndex: { type: Number, required: true, min: 0 },
    toIndex: { type: Number, required: true, min: 1 },
    departureTime: { type: String, default: '' },
    arrivalTime: { type: String, default: '' },
    coachClass: {
      type: String,
      enum: ['1A', '2A', '3A', 'SL', 'CC'],
      required: true,
    },
    bookingType: {
      type: String,
      enum: ['STANDARD', 'MID_JOURNEY', 'GROUP'],
      default: 'STANDARD',
    },
    status: {
      type: String,
      enum: ['PENDING_PAYMENT', 'CONFIRMED', 'WAITING', 'CANCELLED', 'FAILED'],
      default: 'PENDING_PAYMENT',
    },
    passengers: {
      type: [PassengerSubSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 6,
        message: 'A booking must have between 1 and 6 passengers.',
      },
    },
    requestedSeatIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Seat',
      },
    ],
    groupBookingMeta: {
      isGroup: { type: Boolean, default: false },
      adjacentSatisfied: { type: Boolean, default: false },
      strategyUsed: { type: String, default: '' },
    },
    totalFare: {
      type: Number,
      required: true,
      min: 0,
    },
    distanceKm: {
      type: Number,
      required: true,
      min: 1,
    },
    qrCodeData: {
      type: String,
      default: '',
    },
    upgradePreference: {
      optedIn: { type: Boolean, default: false },
      targetClasses: { type: [String], default: [] },
      status: {
        type: String,
        enum: ['NONE', 'MONITORING', 'OFFER_AVAILABLE', 'UPGRADED', 'DECLINED'],
        default: 'NONE',
      },
      pendingOffer: {
        offerId: { type: String, default: null },
        fromClass: { type: String, default: null },
        toClass: { type: String, default: null },
        newCoachCode: { type: String, default: null },
        newSeatIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Seat' }],
        newSeatLabels: { type: [String], default: [] },
        additionalFare: { type: Number, default: 0 },
        expiresAt: { type: Date, default: null },
      },
      upgradeHistory: [
        {
          upgradedAt: Date,
          fromClass: String,
          toClass: String,
          oldSeats: [String],
          newSeats: [String],
          additionalFare: Number,
        },
      ],
    },
    cancellationHistory: [
      {
        cancelledAt: { type: Date, default: Date.now },
        reason: { type: String, default: 'User requested cancellation' },
        refundAmount: { type: Number, default: 0 },
        previousStatus: { type: String, default: '' },
      },
    ],
    // Ready for Parts 2-5
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

BookingSchema.index({ user: 1, createdAt: -1 });
BookingSchema.index({ train: 1, journeyDate: 1, status: 1 });

export const Booking = mongoose.model('Booking', BookingSchema);
