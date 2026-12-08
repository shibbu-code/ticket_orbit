import { Train } from '../../models/Train.js';
import { TrainRoute } from '../../models/TrainRoute.js';
import { Coach } from '../../models/Coach.js';
import { Seat } from '../../models/Seat.js';
import { SeatAllocation } from '../../models/SeatAllocation.js';
import { AppError } from '../../utils/AppError.js';

function getOccupancyIndicator(pct) {
  if (pct >= 85) return { color: 'RED', label: 'High Occupancy' };
  if (pct >= 60) return { color: 'ORANGE', label: 'Limited Availability' };
  return { color: 'GREEN', label: 'Available' };
}

export async function getTrainLiveOccupancy({ trainId, journeyDate }) {
  if (!journeyDate) {
    throw new AppError('Journey date is required.', 400, 'MISSING_DATE');
  }

  const [train, route, coaches, seats, activeAllocs] = await Promise.all([
    Train.findById(trainId).lean(),
    TrainRoute.findOne({ train: trainId }).lean(),
    Coach.find({ train: trainId }).sort({ coachOrder: 1 }).lean(),
    Seat.find({ train: trainId }).select('_id coachCode coachClass').lean(),
    SeatAllocation.find({
      train: trainId,
      journeyDate,
      status: 'ACTIVE',
    })
      .select('seat coachCode fromIndex toIndex')
      .lean(),
  ]);

  if (!train || !route) {
    throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');
  }

  const totalSeats = seats.length;
  const distinctOccupiedSeats = new Set(activeAllocs.map((a) => String(a.seat)));
  const occupiedSeatsCount = distinctOccupiedSeats.size;
  const availableSeatsCount = Math.max(0, totalSeats - occupiedSeatsCount);
  const occupancyPercentage =
    totalSeats > 0 ? Math.round((occupiedSeatsCount / totalSeats) * 100) : 0;

  // Coach-wise occupancy
  const seatsByCoach = new Map();
  for (const s of seats) {
    if (!seatsByCoach.has(s.coachCode)) seatsByCoach.set(s.coachCode, []);
    seatsByCoach.get(s.coachCode).push(String(s._id));
  }

  const coachOccupancy = coaches.map((c) => {
    const cSeats = seatsByCoach.get(c.coachCode) || [];
    const cOccupied = cSeats.filter((id) => distinctOccupiedSeats.has(id)).length;
    const cTotal = cSeats.length;
    const cAvail = Math.max(0, cTotal - cOccupied);
    const pct = cTotal > 0 ? Math.round((cOccupied / cTotal) * 100) : 0;
    return {
      coachCode: c.coachCode,
      coachClass: c.coachClass,
      totalSeats: cTotal,
      occupiedSeats: cOccupied,
      availableSeats: cAvail,
      occupancyPercentage: pct,
      indicator: getOccupancyIndicator(pct),
    };
  });

  // Segment/Route-wise occupancy (leg by leg)
  const routeSegmentOccupancy = [];
  for (let idx = 0; idx < route.stops.length - 1; idx += 1) {
    const legOccupied = new Set(
      activeAllocs
        .filter((a) => idx >= a.fromIndex && idx < a.toIndex)
        .map((a) => String(a.seat))
    ).size;
    const pct = totalSeats > 0 ? Math.round((legOccupied / totalSeats) * 100) : 0;
    routeSegmentOccupancy.push({
      legIndex: idx,
      segment: `${route.stops[idx].stationCode} → ${route.stops[idx + 1].stationCode}`,
      occupiedSeats: legOccupied,
      availableSeats: Math.max(0, totalSeats - legOccupied),
      occupancyPercentage: pct,
      indicator: getOccupancyIndicator(pct),
    });
  }

  return {
    train: {
      _id: train._id,
      trainNumber: train.trainNumber,
      name: train.name,
      type: train.type,
    },
    journeyDate,
    inventoryCategory: 'LIVE_PART_1_BOOKING_INVENTORY',
    dataDisclosure:
      'Live occupancy calculated strictly from actual Part 1 Seat & SeatAllocation records (distinct from Part 2 ML forecasts).',
    summary: {
      totalCoaches: coaches.length,
      totalSeats,
      occupiedSeats: occupiedSeatsCount,
      availableSeats: availableSeatsCount,
      occupancyPercentage,
      indicator: getOccupancyIndicator(occupancyPercentage),
    },
    coachOccupancy,
    routeSegmentOccupancy,
  };
}
