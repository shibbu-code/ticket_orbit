import { Station } from '../models/Station.js';
import { Train } from '../models/Train.js';
import { TrainRoute } from '../models/TrainRoute.js';
import { Coach } from '../models/Coach.js';
import { Seat } from '../models/Seat.js';
import { SeatAllocation } from '../models/SeatAllocation.js';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { AppError } from '../utils/AppError.js';
import {
  CLASS_MULTIPLIERS,
  CLASS_ORDER,
  computeDuration,
  getDayCode,
} from '../utils/segmentHelpers.js';

export async function listStations(searchQuery = '') {
  const filter = searchQuery
    ? {
        $or: [
          { code: { $regex: searchQuery, $options: 'i' } },
          { name: { $regex: searchQuery, $options: 'i' } },
          { city: { $regex: searchQuery, $options: 'i' } },
        ],
      }
    : {};
  return Station.find(filter).sort({ isMajorHub: -1, name: 1 }).lean();
}

export async function searchTrains({
  fromCode,
  toCode,
  journeyDate,
  coachClass = '',
  trainType = '',
  onlyAvailable = false,
  sortBy = 'departure',
}) {
  if (!fromCode || !toCode || !journeyDate) {
    throw new AppError(
      'Source station, destination station, and journey date are required.',
      400,
      'MISSING_SEARCH_PARAMS'
    );
  }

  const fromUpper = fromCode.toUpperCase().trim();
  const toUpper = toCode.toUpperCase().trim();
  if (fromUpper === toUpper) {
    throw new AppError(
      'Source and destination stations cannot be the same.',
      400,
      'SAME_STATIONS'
    );
  }

  const routes = await TrainRoute.find({
    'stops.stationCode': { $all: [fromUpper, toUpper] },
  })
    .populate('train')
    .lean();

  const dayCode = getDayCode(journeyDate);
  const results = [];

  for (const route of routes) {
    const train = route.train;
    if (!train || !train.isActive) continue;
    if (trainType && train.type !== trainType.toUpperCase()) continue;
    if (coachClass && !train.classes.includes(coachClass.toUpperCase())) continue;

    const fromStop = route.stops.find((s) => s.stationCode === fromUpper);
    const toStop = route.stops.find((s) => s.stationCode === toUpper);
    if (!fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder) {
      continue;
    }

    const runsOnDate = train.runningDays.includes(dayCode);
    const fromIndex = fromStop.stopOrder;
    const toIndex = toStop.stopOrder;
    const distanceKm = Math.max(10, toStop.distanceKm - fromStop.distanceKm);
    const duration = computeDuration(
      fromStop.departureTime || fromStop.arrivalTime,
      toStop.arrivalTime || toStop.departureTime,
      fromStop.dayOffset,
      toStop.dayOffset
    );

    const isMidJourney = fromIndex > 0 || toIndex < route.stops.length - 1;

    // Fetch coaches, seat counts, and overlapping ACTIVE allocations
    const [coaches, seats, overlappingAllocs, waitingDocs] = await Promise.all([
      Coach.find({ train: train._id }).sort({ coachOrder: 1 }).lean(),
      Seat.find({ train: train._id }).select('_id coachClass').lean(),
      SeatAllocation.find({
        train: train._id,
        journeyDate,
        status: 'ACTIVE',
        fromIndex: { $lt: toIndex },
        toIndex: { $gt: fromIndex },
      })
        .select('seat coachClass')
        .lean(),
      WaitingQueue.find({
        train: train._id,
        journeyDate,
        status: 'WAITING',
        fromIndex: { $lt: toIndex },
        toIndex: { $gt: fromIndex },
      })
        .select('coachClass passengersCount')
        .lean(),
    ]);

    const occupiedSeatIdsByClass = {};
    for (const alloc of overlappingAllocs) {
      if (!occupiedSeatIdsByClass[alloc.coachClass]) {
        occupiedSeatIdsByClass[alloc.coachClass] = new Set();
      }
      occupiedSeatIdsByClass[alloc.coachClass].add(String(alloc.seat));
    }

    const totalSeatsByClass = {};
    for (const s of seats) {
      totalSeatsByClass[s.coachClass] = (totalSeatsByClass[s.coachClass] || 0) + 1;
    }

    const waitingByClass = {};
    for (const w of waitingDocs) {
      waitingByClass[w.coachClass] = (waitingByClass[w.coachClass] || 0) + 1;
    }

    const classAvailability = [];
    let totalAvailableSeats = 0;

    const orderedClasses = [...train.classes].sort(
      (a, b) => CLASS_ORDER.indexOf(a) - CLASS_ORDER.indexOf(b)
    );

    for (const cls of orderedClasses) {
      const total = totalSeatsByClass[cls] || 0;
      const occupied = occupiedSeatIdsByClass[cls]?.size || 0;
      const available = Math.max(0, total - occupied);
      const waitingCount = waitingByClass[cls] || 0;
      const coachForClass = coaches.find((c) => c.coachClass === cls);
      const multiplier = coachForClass?.fareMultiplier || CLASS_MULTIPLIERS[cls] || 1.0;
      const fare = Math.round(distanceKm * train.baseFarePerKm * multiplier);

      totalAvailableSeats += available;
      classAvailability.push({
        coachClass: cls,
        totalSeats: total,
        occupiedSeats: occupied,
        availableSeats: available,
        waitingListCount: waitingCount,
        fare,
        status: available > 0 ? 'AVAILABLE' : 'WAITLIST',
      });
    }

    if (onlyAvailable && totalAvailableSeats === 0) {
      continue;
    }

    results.push({
      trainId: train._id,
      trainNumber: train.trainNumber,
      trainName: train.name,
      trainType: train.type,
      runningDays: train.runningDays,
      runsOnDate,
      amenities: train.amenities,
      journeyDate,
      isMidJourney,
      fromStop,
      toStop,
      fromIndex,
      toIndex,
      totalStopsInRoute: route.stops.length,
      distanceKm,
      departureTime: fromStop.departureTime || fromStop.arrivalTime,
      arrivalTime: toStop.arrivalTime || toStop.departureTime,
      durationMinutes: duration.minutes,
      durationLabel: duration.label,
      classAvailability,
      totalAvailableSeats,
      lowestFare: classAvailability.length
        ? Math.min(...classAvailability.map((c) => c.fare))
        : 0,
      coachesCount: coaches.length,
    });
  }

  // Sorting
  results.sort((a, b) => {
    if (sortBy === 'duration') return a.durationMinutes - b.durationMinutes;
    if (sortBy === 'fare') return a.lowestFare - b.lowestFare;
    if (sortBy === 'availability') return b.totalAvailableSeats - a.totalAvailableSeats;
    // Default: departure time
    return (a.departureTime || '').localeCompare(b.departureTime || '');
  });

  return {
    query: { fromCode: fromUpper, toCode: toUpper, journeyDate, dayCode },
    count: results.length,
    trains: results,
  };
}

export async function getTrainDetails(trainId, { fromCode, toCode, journeyDate } = {}) {
  const train = await Train.findById(trainId).lean();
  if (!train) {
    throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');
  }

  const route = await TrainRoute.findOne({ train: trainId }).lean();
  if (!route) {
    throw new AppError('Train route not found.', 404, 'ROUTE_NOT_FOUND');
  }

  const coaches = await Coach.find({ train: trainId }).sort({ coachOrder: 1 }).lean();

  let segmentSummary = null;
  if (fromCode && toCode && journeyDate) {
    const searchRes = await searchTrains({ fromCode, toCode, journeyDate });
    segmentSummary =
      searchRes.trains.find((t) => String(t.trainId) === String(trainId)) || null;
  }

  return {
    train,
    stops: route.stops,
    coaches,
    segmentSummary,
  };
}
