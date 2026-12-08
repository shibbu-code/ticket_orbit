import { Coach } from '../models/Coach.js';
import { AppError } from '../utils/AppError.js';
import { CLASS_MULTIPLIERS } from '../utils/segmentHelpers.js';
import {
  findAvailableSeatsForSegment,
  resolveRouteSegment,
} from './seatAllocation.service.js';

/**
 * Smart Group Booking seat-combination finder:
 * 1) Same Coach + Same Bay (truly adjacent berths)
 * 2) Same Coach + Contiguous/Nearby Bays
 * 3) Multi-Coach Split Alternative
 */
export async function findGroupSeatCombinations({
  trainId,
  journeyDate,
  fromCode,
  toCode,
  coachClass,
  groupSize,
}) {
  const size = Number(groupSize);
  if (!size || size < 2 || size > 6) {
    throw new AppError('Group size must be between 2 and 6 passengers.', 400, 'INVALID_GROUP_SIZE');
  }

  const segment = await resolveRouteSegment(trainId, fromCode, toCode);
  const cls = coachClass.toUpperCase();
  const availableSeats = await findAvailableSeatsForSegment({
    trainId,
    journeyDate,
    coachClass: cls,
    fromIndex: segment.fromIndex,
    toIndex: segment.toIndex,
  });

  const coaches = await Coach.find({ train: trainId, coachClass: cls })
    .sort({ coachOrder: 1 })
    .lean();

  const coachMult = coaches[0]?.fareMultiplier || CLASS_MULTIPLIERS[cls] || 1.0;
  const farePerPassenger = Math.round(segment.distanceKm * segment.train.baseFarePerKm * coachMult);

  const byCoach = new Map();
  for (const seat of availableSeats) {
    if (!byCoach.has(seat.coachCode)) byCoach.set(seat.coachCode, []);
    byCoach.get(seat.coachCode).push(seat);
  }

  const combinations = [];

  // Strategy 1: Same Coach + Same Bay (or adjacent bays)
  for (const coach of coaches) {
    const coachSeats = (byCoach.get(coach.coachCode) || []).sort(
      (a, b) => a.seatNumber - b.seatNumber
    );
    if (coachSeats.length < size) continue;

    // Group by bayNumber
    const byBay = new Map();
    for (const s of coachSeats) {
      if (!byBay.has(s.bayNumber)) byBay.set(s.bayNumber, []);
      byBay.get(s.bayNumber).push(s);
    }

    for (const [bayNumber, baySeats] of byBay.entries()) {
      if (baySeats.length >= size) {
        const picked = baySeats.slice(0, size);
        combinations.push({
          id: `SAME_BAY_${coach.coachCode}_B${bayNumber}`,
          strategy: 'SAME_BAY_ADJACENT',
          label: `Adjacent in Coach ${coach.coachCode} (Bay ${bayNumber})`,
          adjacentSatisfied: true,
          coachCodes: [coach.coachCode],
          seats: picked,
          farePerPassenger,
          totalFare: farePerPassenger * size,
          score: 100,
        });
      }
    }

    // Strategy 2: Same Coach sliding window (minimizes seat number spread)
    let bestWindow = null;
    let bestSpread = Infinity;
    for (let i = 0; i <= coachSeats.length - size; i += 1) {
      const slice = coachSeats.slice(i, i + size);
      const spread = slice[slice.length - 1].seatNumber - slice[0].seatNumber;
      if (spread < bestSpread) {
        bestSpread = spread;
        bestWindow = slice;
      }
    }
    if (bestWindow) {
      const sameBayAlreadyAdded = combinations.some(
        (c) =>
          c.coachCodes[0] === coach.coachCode &&
          c.seats.map((s) => s.seatLabel).join(',') === bestWindow.map((s) => s.seatLabel).join(',')
      );
      if (!sameBayAlreadyAdded) {
        combinations.push({
          id: `SAME_COACH_${coach.coachCode}`,
          strategy: 'SAME_COACH_NEARBY',
          label: `Together in Coach ${coach.coachCode} (Nearby Bays)`,
          adjacentSatisfied: bestSpread <= size + 2,
          coachCodes: [coach.coachCode],
          seats: bestWindow,
          farePerPassenger,
          totalFare: farePerPassenger * size,
          score: 80 - Math.min(30, bestSpread),
        });
      }
    }
  }

  // Strategy 3: Split across coaches if needed or as an alternative
  if (availableSeats.length >= size && combinations.length === 0) {
    const splitSeats = availableSeats.slice(0, size);
    const coachSet = [...new Set(splitSeats.map((s) => s.coachCode))];
    combinations.push({
      id: `SPLIT_${coachSet.join('_')}`,
      strategy: 'MULTI_COACH_SPLIT',
      label: `Split Across Coaches (${coachSet.join(' + ')})`,
      adjacentSatisfied: false,
      coachCodes: coachSet,
      seats: splitSeats,
      farePerPassenger,
      totalFare: farePerPassenger * size,
      score: 40,
    });
  }

  combinations.sort((a, b) => b.score - a.score);

  return {
    train: {
      _id: segment.train._id,
      trainNumber: segment.train.trainNumber,
      name: segment.train.name,
    },
    journeyDate,
    coachClass: cls,
    groupSize: size,
    segment: {
      fromStationCode: segment.fromStop.stationCode,
      toStationCode: segment.toStop.stationCode,
      fromIndex: segment.fromIndex,
      toIndex: segment.toIndex,
      distanceKm: segment.distanceKm,
      durationLabel: segment.duration.label,
    },
    totalAvailableInClass: availableSeats.length,
    canConfirmAll: availableSeats.length >= size,
    combinations,
  };
}
