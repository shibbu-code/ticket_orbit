import { TrainRoute } from '../models/TrainRoute.js';
import { Coach } from '../models/Coach.js';
import { Seat } from '../models/Seat.js';
import { SeatAllocation } from '../models/SeatAllocation.js';
import { AppError } from '../utils/AppError.js';
import {
  buildActiveSegmentKeys,
  CLASS_MULTIPLIERS,
  computeDuration,
  segmentsOverlap,
} from '../utils/segmentHelpers.js';

/**
 * Converts station codes on a train route into 0-based stop indices [fromIndex, toIndex).
 */
export async function resolveRouteSegment(trainId, fromCode, toCode) {
  const route = await TrainRoute.findOne({ train: trainId }).populate('train').lean();
  if (!route || !route.train) {
    throw new AppError('Train route not found.', 404, 'ROUTE_NOT_FOUND');
  }

  const fromUpper = String(fromCode).toUpperCase().trim();
  const toUpper = String(toCode).toUpperCase().trim();

  const fromStop = route.stops.find((s) => s.stationCode === fromUpper);
  const toStop = route.stops.find((s) => s.stationCode === toUpper);

  if (!fromStop || !toStop) {
    throw new AppError(
      `Train ${route.train.trainNumber} does not serve both ${fromUpper} and ${toUpper}.`,
      400,
      'INVALID_ROUTE_STATIONS'
    );
  }
  if (fromStop.stopOrder >= toStop.stopOrder) {
    throw new AppError(
      'Boarding station must precede destination station along the route.',
      400,
      'INVALID_SEGMENT_ORDER'
    );
  }

  const distanceKm = Math.max(10, toStop.distanceKm - fromStop.distanceKm);
  const duration = computeDuration(
    fromStop.departureTime || fromStop.arrivalTime,
    toStop.arrivalTime || toStop.departureTime,
    fromStop.dayOffset,
    toStop.dayOffset
  );

  return {
    train: route.train,
    stops: route.stops,
    fromStop,
    toStop,
    fromIndex: fromStop.stopOrder,
    toIndex: toStop.stopOrder,
    distanceKm,
    duration,
    isMidJourney: fromStop.stopOrder > 0 || toStop.stopOrder < route.stops.length - 1,
  };
}

/**
 * Returns coach-wise seat map for [fromIndex, toIndex) with dynamic segment breakdown.
 */
export async function getSeatAvailabilityMap({
  trainId,
  journeyDate,
  fromCode,
  toCode,
  coachClass,
}) {
  const segment = await resolveRouteSegment(trainId, fromCode, toCode);
  const { fromIndex, toIndex, train, stops } = segment;

  const coachFilter = { train: trainId };
  if (coachClass) {
    coachFilter.coachClass = coachClass.toUpperCase();
  }

  const coaches = await Coach.find(coachFilter).sort({ coachOrder: 1 }).lean();
  const coachIds = coaches.map((c) => c._id);

  const [seats, allActiveAllocations] = await Promise.all([
    Seat.find({ coach: { $in: coachIds } }).sort({ seatNumber: 1 }).lean(),
    SeatAllocation.find({
      train: trainId,
      journeyDate,
      coach: { $in: coachIds },
      status: 'ACTIVE',
    })
      .select('seat fromIndex toIndex fromStationCode toStationCode passengerName allocationSource')
      .lean(),
  ]);

  const allocsBySeat = new Map();
  for (const alloc of allActiveAllocations) {
    const key = String(alloc.seat);
    if (!allocsBySeat.has(key)) allocsBySeat.set(key, []);
    allocsBySeat.get(key).push(alloc);
  }

  const seatsByCoach = new Map();
  for (const seat of seats) {
    const seatAllocs = allocsBySeat.get(String(seat._id)) || [];
    const overlapping = seatAllocs.filter((a) =>
      segmentsOverlap(a.fromIndex, a.toIndex, fromIndex, toIndex)
    );
    const isAvailable = overlapping.length === 0;
    const hasNonOverlappingReuse = isAvailable && seatAllocs.length > 0;

    const enrichedSeat = {
      ...seat,
      isAvailable,
      hasNonOverlappingReuse,
      occupiedSegments: seatAllocs.map((a) => ({
        fromIndex: a.fromIndex,
        toIndex: a.toIndex,
        fromStationCode: a.fromStationCode,
        toStationCode: a.toStationCode,
        allocationSource: a.allocationSource,
      })),
    };

    const cKey = String(seat.coach);
    if (!seatsByCoach.has(cKey)) seatsByCoach.set(cKey, []);
    seatsByCoach.get(cKey).push(enrichedSeat);
  }

  const coachMaps = coaches.map((coach) => {
    const coachSeats = seatsByCoach.get(String(coach._id)) || [];
    const availableCount = coachSeats.filter((s) => s.isAvailable).length;
    const reusableCount = coachSeats.filter((s) => s.hasNonOverlappingReuse).length;
    const farePerPassenger = Math.round(
      segment.distanceKm * train.baseFarePerKm * (coach.fareMultiplier || CLASS_MULTIPLIERS[coach.coachClass] || 1)
    );
    return {
      ...coach,
      availableSeats: availableCount,
      reusableSeatsCount: reusableCount,
      farePerPassenger,
      seats: coachSeats,
    };
  });

  return {
    train: {
      _id: train._id,
      trainNumber: train.trainNumber,
      name: train.name,
      type: train.type,
    },
    journeyDate,
    segment: {
      fromIndex,
      toIndex,
      fromStationCode: segment.fromStop.stationCode,
      fromStationName: segment.fromStop.stationName,
      toStationCode: segment.toStop.stationCode,
      toStationName: segment.toStop.stationName,
      distanceKm: segment.distanceKm,
      durationLabel: segment.duration.label,
      isMidJourney: segment.isMidJourney,
    },
    stops: stops.map((s) => ({
      stopOrder: s.stopOrder,
      stationCode: s.stationCode,
      stationName: s.stationName,
      arrivalTime: s.arrivalTime,
      departureTime: s.departureTime,
    })),
    coaches: coachMaps,
  };
}

/**
 * Finds all available seats in a specific train/date/class for [fromIndex, toIndex).
 */
export async function findAvailableSeatsForSegment({
  trainId,
  journeyDate,
  coachClass,
  fromIndex,
  toIndex,
  session = null,
}) {
  const [allSeats, overlappingAllocs] = await Promise.all([
    Seat.find({ train: trainId, coachClass })
      .sort({ coachCode: 1, seatNumber: 1 })
      .session(session)
      .lean(),
    SeatAllocation.find({
      train: trainId,
      journeyDate,
      coachClass,
      status: 'ACTIVE',
      fromIndex: { $lt: toIndex },
      toIndex: { $gt: fromIndex },
    })
      .select('seat')
      .session(session)
      .lean(),
  ]);

  const occupiedSet = new Set(overlappingAllocs.map((a) => String(a.seat)));
  return allSeats.filter((s) => !occupiedSet.has(String(s._id)));
}

/**
 * Atomically reserves SeatAllocation records for [fromIndex, toIndex).
 * Validates zero overlaps and relies on SeatAllocation unique partial index
 * on `activeSegmentKeys` + Mongoose session transaction for concurrency safety.
 */
export async function allocateSeatsAtomically({
  booking,
  seatsToAllocate,
  allocationSource = 'DIRECT',
  session = null,
}) {
  if (seatsToAllocate.length !== booking.passengers.length) {
    throw new AppError(
      'Allocated seat count does not match passenger count.',
      400,
      'SEAT_COUNT_MISMATCH'
    );
  }

  // Double-check overlap inside transaction
  const seatIds = seatsToAllocate.map((s) => s._id);
  const existingOverlap = await SeatAllocation.findOne({
    seat: { $in: seatIds },
    journeyDate: booking.journeyDate,
    status: 'ACTIVE',
    fromIndex: { $lt: booking.toIndex },
    toIndex: { $gt: booking.fromIndex },
  }).session(session);

  if (existingOverlap) {
    throw new AppError(
      `Seat ${existingOverlap.seatLabel} is already allocated for an overlapping journey segment (${existingOverlap.fromStationCode} → ${existingOverlap.toStationCode}).`,
      409,
      'SEAT_SEGMENT_CONFLICT'
    );
  }

  const allocationDocs = booking.passengers.map((passenger, idx) => {
    const seat = seatsToAllocate[idx];
    const activeSegmentKeys = buildActiveSegmentKeys(
      seat._id,
      booking.journeyDate,
      booking.fromIndex,
      booking.toIndex
    );
    return {
      train: booking.train,
      journeyDate: booking.journeyDate,
      coach: seat.coach,
      seat: seat._id,
      coachClass: seat.coachClass,
      coachCode: seat.coachCode,
      seatNumber: seat.seatNumber,
      seatLabel: seat.seatLabel,
      booking: booking._id,
      user: booking.user,
      passengerName: passenger.name,
      passengerIndex: idx,
      fromIndex: booking.fromIndex,
      toIndex: booking.toIndex,
      fromStationCode: booking.fromStationCode,
      toStationCode: booking.toStationCode,
      activeSegmentKeys,
      status: 'ACTIVE',
      allocationSource,
      allocatedAt: new Date(),
    };
  });

  // Insert with session; unique partial index on activeSegmentKeys enforces strict atomicity
  const created = await SeatAllocation.insertMany(allocationDocs, {
    session,
    ordered: true,
  });

  return created;
}

/**
 * Releases active SeatAllocation entries for a booking while preserving history.
 */
export async function releaseAllocationsForBooking({
  bookingId,
  newStatus = 'RELEASED',
  notes = '',
  session = null,
}) {
  const released = await SeatAllocation.updateMany(
    { booking: bookingId, status: 'ACTIVE' },
    {
      $set: {
        status: newStatus,
        activeSegmentKeys: [],
        releasedAt: new Date(),
        ...(notes ? { notes } : {}),
      },
    },
    { session }
  );
  return released;
}

/**
 * Returns complete seat allocation history for auditing and visualization.
 */
export async function getSeatAllocationHistory({ trainId, journeyDate, seatId, bookingId }) {
  const filter = {};
  if (trainId) filter.train = trainId;
  if (journeyDate) filter.journeyDate = journeyDate;
  if (seatId) filter.seat = seatId;
  if (bookingId) filter.booking = bookingId;

  return SeatAllocation.find(filter)
    .sort({ allocatedAt: -1 })
    .limit(200)
    .populate('booking', 'pnr status bookingType')
    .lean();
}
