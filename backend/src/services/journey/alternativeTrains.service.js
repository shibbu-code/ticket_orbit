import { TrainRoute } from '../../models/TrainRoute.js';
import { TrainStatus } from '../../models/TrainStatus.js';
import { AppError } from '../../utils/AppError.js';
import { searchTrains } from '../trainSearch.service.js';
import { CLASS_MULTIPLIERS, computeDuration } from '../../utils/segmentHelpers.js';

function hhmmToMins(str) {
  if (!str) return 9999;
  const [h, m] = str.split(':').map(Number);
  return h * 60 + m;
}

export async function findAlternativeTrains({
  fromCode,
  toCode,
  journeyDate,
  sortBy = 'earliest_departure',
}) {
  if (!fromCode || !toCode || !journeyDate) {
    throw new AppError(
      'Source station, destination station, and journey date are required.',
      400,
      'MISSING_ALT_PARAMS'
    );
  }

  const fromUpper = fromCode.toUpperCase().trim();
  const toUpper = toCode.toUpperCase().trim();

  const directSearch = await searchTrains({
    fromCode: fromUpper,
    toCode: toUpper,
    journeyDate,
  });

  const directTrainIds = directSearch.trains.map((t) => t.trainId);
  const statuses = await TrainStatus.find({
    train: { $in: directTrainIds },
    journeyDate,
  }).lean();
  const statusMap = new Map(statuses.map((s) => [String(s.train), s]));

  const suggestions = [];

  for (const t of directSearch.trains) {
    const st = statusMap.get(String(t.trainId));
    suggestions.push({
      suggestionCategory: 'SUGGESTION_ONLY',
      connectionCount: 0,
      trainId: t.trainId,
      trainNumber: t.trainNumber,
      trainName: t.trainName,
      trainType: t.trainType,
      fromCode: fromUpper,
      toCode: toUpper,
      departureTime: t.departureTime,
      arrivalTime: t.arrivalTime,
      durationMinutes: t.durationMinutes,
      durationLabel: t.durationLabel,
      lowestFare: t.lowestFare,
      totalAvailableSeats: t.totalAvailableSeats,
      classAvailability: t.classAvailability,
      liveStatus: st
        ? {
            runningState: st.runningState,
            delayMinutes: st.delayMinutes,
            delayReason: st.delayReason,
          }
        : { runningState: 'ON_TIME', delayMinutes: 0, delayReason: '' },
      legs: [
        {
          trainId: t.trainId,
          trainNumber: t.trainNumber,
          trainName: t.trainName,
          from: fromUpper,
          to: toUpper,
          departureTime: t.departureTime,
          arrivalTime: t.arrivalTime,
        },
      ],
    });
  }

  // Add 1-stop connecting options across TrainRoute
  const allRoutes = await TrainRoute.find({}).populate('train').lean();
  for (const r1 of allRoutes) {
    if (!r1.train?.isActive) continue;
    const s1 = r1.stops.find((s) => s.stationCode === fromUpper);
    if (!s1) continue;

    for (const hub of r1.stops) {
      if (hub.stopOrder <= s1.stopOrder || hub.stationCode === toUpper) continue;

      for (const r2 of allRoutes) {
        if (!r2.train?.isActive || String(r1.train._id) === String(r2.train._id)) continue;
        const s2Start = r2.stops.find((s) => s.stationCode === hub.stationCode);
        const s2End = r2.stops.find((s) => s.stationCode === toUpper);
        if (!s2Start || !s2End || s2Start.stopOrder >= s2End.stopOrder) continue;

        const d1 = computeDuration(
          s1.departureTime || s1.arrivalTime,
          hub.arrivalTime || hub.departureTime,
          s1.dayOffset,
          hub.dayOffset
        );
        const d2 = computeDuration(
          s2Start.departureTime || s2Start.arrivalTime,
          s2End.arrivalTime || s2End.departureTime,
          s2Start.dayOffset,
          s2End.dayOffset
        );
        const totalMins = d1.minutes + d2.minutes + 45; // include estimated transfer buffer
        const dist1 = Math.max(10, hub.distanceKm - s1.distanceKm);
        const dist2 = Math.max(10, s2End.distanceKm - s2Start.distanceKm);
        const cls1 = r1.train.classes[r1.train.classes.length - 1];
        const cls2 = r2.train.classes[r2.train.classes.length - 1];
        const estFare =
          Math.round(dist1 * r1.train.baseFarePerKm * (CLASS_MULTIPLIERS[cls1] || 1)) +
          Math.round(dist2 * r2.train.baseFarePerKm * (CLASS_MULTIPLIERS[cls2] || 1));

        suggestions.push({
          suggestionCategory: 'SUGGESTION_ONLY',
          connectionCount: 1,
          hubStationCode: hub.stationCode,
          hubStationName: hub.stationName,
          trainId: r1.train._id,
          trainNumber: `${r1.train.trainNumber} + ${r2.train.trainNumber}`,
          trainName: `Via ${hub.stationName}`,
          trainType: 'CONNECTING',
          fromCode: fromUpper,
          toCode: toUpper,
          departureTime: s1.departureTime || s1.arrivalTime,
          arrivalTime: s2End.arrivalTime || s2End.departureTime,
          durationMinutes: totalMins,
          durationLabel: `${Math.floor(totalMins / 60)}h ${String(totalMins % 60).padStart(2, '0')}m`,
          lowestFare: estFare,
          totalAvailableSeats: null,
          liveStatus: { runningState: 'CONNECTING_OPTION', delayMinutes: 0, delayReason: '' },
          legs: [
            {
              trainId: r1.train._id,
              trainNumber: r1.train.trainNumber,
              trainName: r1.train.name,
              from: fromUpper,
              to: hub.stationCode,
              departureTime: s1.departureTime || s1.arrivalTime,
              arrivalTime: hub.arrivalTime || hub.departureTime,
            },
            {
              trainId: r2.train._id,
              trainNumber: r2.train.trainNumber,
              trainName: r2.train.name,
              from: hub.stationCode,
              to: toUpper,
              departureTime: s2Start.departureTime || s2Start.arrivalTime,
              arrivalTime: s2End.arrivalTime || s2End.departureTime,
            },
          ],
        });
      }
    }
  }

  suggestions.sort((a, b) => {
    if (sortBy === 'earliest_arrival') {
      return hhmmToMins(a.arrivalTime) - hhmmToMins(b.arrivalTime);
    }
    if (sortBy === 'shortest') {
      return a.durationMinutes - b.durationMinutes;
    }
    if (sortBy === 'fewest_connections') {
      if (a.connectionCount !== b.connectionCount) return a.connectionCount - b.connectionCount;
      return a.durationMinutes - b.durationMinutes;
    }
    if (sortBy === 'lowest_fare') {
      return a.lowestFare - b.lowestFare;
    }
    return hhmmToMins(a.departureTime) - hhmmToMins(b.departureTime);
  });

  return {
    query: { fromCode: fromUpper, toCode: toUpper, journeyDate, sortBy },
    disclaimer:
      'Alternative suggestions use demo train inventory and are clearly separate from confirmed bookings.',
    count: suggestions.length,
    alternatives: suggestions.slice(0, 15),
  };
}
