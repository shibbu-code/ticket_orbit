import QRCode from 'qrcode';
import { Booking } from '../models/Booking.js';
import { Coach } from '../models/Coach.js';
import { Seat } from '../models/Seat.js';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { SeatAllocation } from '../models/SeatAllocation.js';
import { runInTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import {
  CLASS_MULTIPLIERS,
  generatePNR,
  getHigherClasses,
} from '../utils/segmentHelpers.js';
import {
  allocateSeatsAtomically,
  findAvailableSeatsForSegment,
  resolveRouteSegment,
} from './seatAllocation.service.js';
import {
  enqueueBooking,
  selectBestAvailableSeats,
} from './waitingQueue.service.js';
import { createAndEmitNotification } from './notification.service.js';
import { emitTrainAvailabilityUpdate } from '../config/socket.js';

export async function createBookingDraft({
  userId,
  trainId,
  journeyDate,
  fromCode,
  toCode,
  coachClass,
  passengers,
  requestedSeatIds = [],
  bookingType = 'STANDARD',
  upgradeOptIn = false,
  targetUpgradeClasses = [],
  groupBookingMeta = {},
}) {
  if (!Array.isArray(passengers) || passengers.length === 0 || passengers.length > 6) {
    throw new AppError('Between 1 and 6 passengers are required.', 400, 'INVALID_PASSENGERS');
  }

  const cls = String(coachClass).toUpperCase().trim();
  const segment = await resolveRouteSegment(trainId, fromCode, toCode);
  if (!segment.train.classes.includes(cls)) {
    throw new AppError(
      `Coach class ${cls} is not available on train ${segment.train.trainNumber}.`,
      400,
      'INVALID_COACH_CLASS'
    );
  }

  const coach = await Coach.findOne({ train: trainId, coachClass: cls }).lean();
  const multiplier = coach?.fareMultiplier || CLASS_MULTIPLIERS[cls] || 1.0;
  const farePerPassenger = Math.round(segment.distanceKm * segment.train.baseFarePerKm * multiplier);
  const totalFare = farePerPassenger * passengers.length;

  const detectedType =
    bookingType === 'GROUP' || passengers.length > 1 && groupBookingMeta?.isGroup
      ? 'GROUP'
      : segment.isMidJourney
      ? 'MID_JOURNEY'
      : 'STANDARD';

  const higherClasses = getHigherClasses(cls).filter((c) => segment.train.classes.includes(c));
  const validTargets = targetUpgradeClasses.length
    ? targetUpgradeClasses.filter((c) => higherClasses.includes(c))
    : higherClasses;

  const booking = await Booking.create({
    pnr: generatePNR(),
    user: userId,
    train: trainId,
    journeyDate,
    fromStation: segment.fromStop.station,
    toStation: segment.toStop.station,
    fromStationCode: segment.fromStop.stationCode,
    toStationCode: segment.toStop.stationCode,
    fromStationName: segment.fromStop.stationName,
    toStationName: segment.toStop.stationName,
    fromIndex: segment.fromIndex,
    toIndex: segment.toIndex,
    departureTime: segment.fromStop.departureTime || segment.fromStop.arrivalTime || '',
    arrivalTime: segment.toStop.arrivalTime || segment.toStop.departureTime || '',
    coachClass: cls,
    bookingType: detectedType,
    status: 'PENDING_PAYMENT',
    passengers: passengers.map((p) => ({
      name: p.name.trim(),
      age: Number(p.age),
      gender: p.gender || 'OTHER',
      berthPreference: p.berthPreference || 'ANY',
      allocationStatus: 'PENDING',
    })),
    requestedSeatIds,
    groupBookingMeta: {
      isGroup: detectedType === 'GROUP',
      adjacentSatisfied: Boolean(groupBookingMeta?.adjacentSatisfied),
      strategyUsed: groupBookingMeta?.strategyUsed || '',
    },
    totalFare,
    distanceKm: segment.distanceKm,
    upgradePreference: {
      optedIn: Boolean(upgradeOptIn) && higherClasses.length > 0,
      targetClasses: Boolean(upgradeOptIn) ? validTargets : [],
      status: Boolean(upgradeOptIn) && higherClasses.length > 0 ? 'MONITORING' : 'NONE',
    },
  });

  return Booking.findById(booking._id)
    .populate('train', 'trainNumber name type classes')
    .lean();
}

/**
 * Atomically confirms a booking (allocating seats or placing on waiting queue).
 * Used after simulated payment success OR for direct atomic allocation tests.
 */
export async function finalizeBookingAllocation({
  bookingId,
  requestedSeatIdsOverride = null,
  strictRequestedSeats = false,
  allowWaitlist = true,
  session = null,
}) {
  const booking = await Booking.findById(bookingId).session(session);
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }
  if (booking.status === 'CONFIRMED' || booking.status === 'WAITING') {
    return { booking, waitlistEntry: null, alreadyFinalized: true };
  }

  const reqIds = requestedSeatIdsOverride?.length
    ? requestedSeatIdsOverride
    : booking.requestedSeatIds || [];

  const availableSeats = await findAvailableSeatsForSegment({
    trainId: booking.train,
    journeyDate: booking.journeyDate,
    coachClass: booking.coachClass,
    fromIndex: booking.fromIndex,
    toIndex: booking.toIndex,
    session,
  });

  let chosenSeats = [];

  if (reqIds.length > 0) {
    const availMap = new Map(availableSeats.map((s) => [String(s._id), s]));
    const requestedAvailable = reqIds.map((id) => availMap.get(String(id))).filter(Boolean);

    if (requestedAvailable.length === booking.passengers.length) {
      chosenSeats = requestedAvailable;
    } else if (strictRequestedSeats) {
      // Check if seat exists in train/class at all for clearer error
      const seatsExist = await Seat.find({
        _id: { $in: reqIds },
        train: booking.train,
        coachClass: booking.coachClass,
      })
        .session(session)
        .lean();
      if (seatsExist.length !== reqIds.length) {
        throw new AppError(
          'One or more requested seats do not belong to this train or coach class.',
          400,
          'INVALID_SEAT_SELECTION'
        );
      }
      throw new AppError(
        'One or more selected seats are already booked for an overlapping journey segment.',
        409,
        'SEAT_SEGMENT_CONFLICT'
      );
    }
  }

  if (chosenSeats.length === 0 && availableSeats.length >= booking.passengers.length) {
    chosenSeats = selectBestAvailableSeats(availableSeats, booking.passengers) || [];
  }

  if (chosenSeats.length === booking.passengers.length) {
    const source =
      booking.bookingType === 'GROUP'
        ? 'GROUP'
        : booking.bookingType === 'MID_JOURNEY'
        ? 'MID_JOURNEY'
        : 'DIRECT';

    await allocateSeatsAtomically({
      booking,
      seatsToAllocate: chosenSeats,
      allocationSource: source,
      session,
    });

    booking.status = 'CONFIRMED';
    booking.passengers = booking.passengers.map((p, idx) => {
      const seat = chosenSeats[idx];
      const pObj = p.toObject ? p.toObject() : { ...p };
      return {
        ...pObj,
        assignedSeat: seat._id,
        assignedCoachCode: seat.coachCode,
        assignedSeatNumber: seat.seatNumber,
        assignedSeatLabel: seat.seatLabel,
        assignedBerthType: seat.berthType,
        allocationStatus: 'CONFIRMED',
      };
    });

    const qrPayload = JSON.stringify({
      pnr: booking.pnr,
      train: String(booking.train),
      from: booking.fromStationCode,
      to: booking.toStationCode,
      date: booking.journeyDate,
      class: booking.coachClass,
      seats: chosenSeats.map((s) => s.seatLabel),
      status: 'CONFIRMED',
    });
    booking.qrCodeData = await QRCode.toDataURL(qrPayload);
    await booking.save({ session });

    return { booking, waitlistEntry: null, alreadyFinalized: false };
  }

  // No seats available for this segment -> Intelligent Waiting Queue
  if (!allowWaitlist) {
    throw new AppError(
      'No seats available for this journey segment and waitlist is disabled.',
      409,
      'NO_SEATS_AVAILABLE'
    );
  }

  booking.status = 'WAITING';
  booking.passengers = booking.passengers.map((p) => {
    const pObj = p.toObject ? p.toObject() : { ...p };
    return {
      ...pObj,
      allocationStatus: 'WAITING',
    };
  });

  const qrPayload = JSON.stringify({
    pnr: booking.pnr,
    train: String(booking.train),
    from: booking.fromStationCode,
    to: booking.toStationCode,
    date: booking.journeyDate,
    class: booking.coachClass,
    status: 'WAITING',
  });
  booking.qrCodeData = await QRCode.toDataURL(qrPayload);
  await booking.save({ session });

  const waitlistEntry = await enqueueBooking({ booking, session });
  return { booking, waitlistEntry, alreadyFinalized: false };
}

/**
 * Direct atomic booking endpoint (useful for API clients & concurrency testing)
 * that creates + confirms in one atomic transaction without waiting on separate payment step.
 */
export async function createAndConfirmAtomicBooking({
  userId,
  trainId,
  journeyDate,
  fromCode,
  toCode,
  coachClass,
  passengers,
  requestedSeatIds = [],
  strictRequestedSeats = true,
  allowWaitlist = false,
  bookingType = 'STANDARD',
  upgradeOptIn = false,
}) {
  const draft = await createBookingDraft({
    userId,
    trainId,
    journeyDate,
    fromCode,
    toCode,
    coachClass,
    passengers,
    requestedSeatIds,
    bookingType,
    upgradeOptIn,
  });

  try {
    const result = await runInTransaction(async (session) =>
      finalizeBookingAllocation({
        bookingId: draft._id,
        requestedSeatIdsOverride: requestedSeatIds,
        strictRequestedSeats,
        allowWaitlist,
        session,
      })
    );

    const populated = await Booking.findById(result.booking._id)
      .populate('train', 'trainNumber name type')
      .lean();

    emitTrainAvailabilityUpdate(trainId, journeyDate, { reason: 'booking_confirmed' });

    await createAndEmitNotification({
      userId,
      title:
        populated.status === 'CONFIRMED'
          ? `Booking Confirmed (${populated.pnr})`
          : `Added to Waiting List (${populated.pnr})`,
      message:
        populated.status === 'CONFIRMED'
          ? `Seats ${populated.passengers.map((p) => p.assignedSeatLabel).join(', ')} allocated for ${populated.fromStationCode} → ${populated.toStationCode}.`
          : `Your booking for ${populated.fromStationCode} → ${populated.toStationCode} is on the intelligent waiting queue.`,
      type: 'BOOKING',
      relatedBooking: populated._id,
      pnr: populated.pnr,
      actionUrl: `/bookings/${populated._id}`,
    });

    return { booking: populated, waitlistEntry: result.waitlistEntry };
  } catch (err) {
    // Clean up failed draft so orphaned PENDING_PAYMENT isn't left around for direct atomic call
    await Booking.findByIdAndUpdate(draft._id, { $set: { status: 'FAILED' } });
    throw err;
  }
}

export async function getUserBookings(userId, { status = '' } = {}) {
  const filter = { user: userId };
  if (status) filter.status = status.toUpperCase();

  const bookings = await Booking.find(filter)
    .sort({ createdAt: -1 })
    .populate('train', 'trainNumber name type')
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const waitEntries = await WaitingQueue.find({ booking: { $in: bookingIds } })
    .select('booking queueNumber status promotedSeats')
    .lean();
  const waitMap = new Map(waitEntries.map((w) => [String(w.booking), w]));

  return bookings.map((b) => ({
    ...b,
    waitingInfo: waitMap.get(String(b._id)) || null,
  }));
}

export async function getBookingDetails(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, user: userId })
    .populate('train', 'trainNumber name type amenities classes')
    .lean();
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const [allocations, waitingInfo] = await Promise.all([
    SeatAllocation.find({ booking: booking._id }).sort({ passengerIndex: 1 }).lean(),
    WaitingQueue.findOne({ booking: booking._id }).lean(),
  ]);

  return {
    booking,
    allocations,
    waitingInfo,
  };
}

export async function getPassengerDashboardSummary(userId) {
  const bookings = await Booking.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate('train', 'trainNumber name type')
    .lean();

  const todayStr = new Date().toISOString().slice(0, 10);
  const totalBookings = bookings.length;
  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const waitingCount = bookings.filter((b) => b.status === 'WAITING').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  const upcomingJourneys = bookings
    .filter((b) => ['CONFIRMED', 'WAITING'].includes(b.status) && b.journeyDate >= todayStr)
    .sort((a, b) => a.journeyDate.localeCompare(b.journeyDate))
    .slice(0, 5);

  const recentActivity = bookings.slice(0, 6);

  return {
    stats: {
      totalBookings,
      confirmedCount,
      waitingCount,
      cancelledCount,
      upcomingCount: upcomingJourneys.length,
    },
    upcomingJourneys,
    recentActivity,
  };
}
