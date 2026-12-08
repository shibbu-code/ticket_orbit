import axios from 'axios';
import { env } from '../config/env.js';
import { Booking } from '../models/Booking.js';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { Seat } from '../models/Seat.js';
import { SeatAllocation } from '../models/SeatAllocation.js';
import { Train } from '../models/Train.js';
import { TrainRoute } from '../models/TrainRoute.js';
import { PredictionLog } from '../models/PredictionLog.js';
import { AppError } from '../utils/AppError.js';
import { searchTrains } from './trainSearch.service.js';
import { resolveRouteSegment } from './seatAllocation.service.js';
import { CLASS_MULTIPLIERS, computeDuration } from '../utils/segmentHelpers.js';

const aiHttp = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
    'X-Internal-Service-Key': env.aiInternalKey,
  },
});

async function callAiService(method, path, payload = undefined) {
  try {
    const res = await aiHttp.request({
      method,
      url: path,
      ...(payload !== undefined ? { data: payload } : {}),
    });
    return res.data;
  } catch (err) {
    if (err.response) {
      const detail = err.response.data?.detail || err.response.data?.message || 'AI prediction input rejected.';
      throw new AppError(
        typeof detail === 'string' ? detail : JSON.stringify(detail),
        err.response.status === 422 ? 400 : err.response.status,
        'AI_VALIDATION_ERROR'
      );
    }
    throw new AppError(
      'AI prediction microservice is currently unavailable. Please ensure ai-service is running.',
      503,
      'AI_SERVICE_UNAVAILABLE'
    );
  }
}

async function logPrediction({
  predictionType,
  userId = null,
  bookingId = null,
  trainNumber = '',
  sourceStation = '',
  destinationStation = '',
  bookingClass = '',
  journeyDate = '',
  inputSummary = {},
  outputSummary = {},
  modelUsed = '',
  modelVersion = '',
  latencyMs = 0,
  status = 'SUCCESS',
  errorMessage = '',
}) {
  try {
    await PredictionLog.create({
      predictionType,
      user: userId,
      booking: bookingId,
      trainNumber,
      sourceStation,
      destinationStation,
      bookingClass,
      journeyDate,
      inputSummary,
      outputSummary,
      modelUsed,
      modelVersion,
      latencyMs,
      status,
      errorMessage,
    });
  } catch {
    // Non-blocking audit logging
  }
}

/**
 * Helper: gathers non-PII live MongoDB operational metrics for a train/date/class.
 */
async function gatherLiveTrainContext({ trainNumber, journeyDate, sourceStation, destinationStation, bookingClass }) {
  const train = await Train.findOne({ trainNumber: String(trainNumber) }).lean();
  if (!train) return { train: null, totalSeats: 32, occupiedSeats: 0, historicalCancellations: null, bookingCount: null };

  const [totalSeats, cancelledCount, totalBookingsCount] = await Promise.all([
    Seat.countDocuments({ train: train._id, coachClass: bookingClass }),
    Booking.countDocuments({ train: train._id, coachClass: bookingClass, status: 'CANCELLED' }),
    Booking.countDocuments({ train: train._id, coachClass: bookingClass }),
  ]);

  let occupiedSeats = 0;
  try {
    const seg = await resolveRouteSegment(train._id, sourceStation, destinationStation);
    const activeAllocs = await SeatAllocation.distinct('seat', {
      train: train._id,
      journeyDate,
      coachClass: bookingClass,
      status: 'ACTIVE',
      fromIndex: { $lt: seg.toIndex },
      toIndex: { $gt: seg.fromIndex },
    });
    occupiedSeats = activeAllocs.length;
  } catch {
    occupiedSeats = 0;
  }

  return {
    train,
    totalSeats: totalSeats || 24,
    occupiedSeats,
    occupancyRatio: totalSeats > 0 ? Number((occupiedSeats / totalSeats).toFixed(4)) : null,
    historicalCancellations: cancelledCount > 0 ? cancelledCount : null,
    bookingCount: totalBookingsCount > 10 ? totalBookingsCount : null,
  };
}

export async function predictTicketConfirmation({
  userId,
  bookingId = null,
  trainNumber,
  journeyDate,
  sourceStation,
  destinationStation,
  bookingClass,
  currentWlPosition,
}) {
  let targetParams = {
    trainNumber,
    journeyDate,
    sourceStation,
    destinationStation,
    bookingClass,
    currentWlPosition,
  };

  // If bookingId provided, securely fetch non-PII details owned by the requesting user
  if (bookingId) {
    const booking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate('train', 'trainNumber')
      .lean();
    if (!booking) {
      throw new AppError('Waiting-list booking not found.', 404, 'BOOKING_NOT_FOUND');
    }
    const wlEntry = await WaitingQueue.findOne({ booking: booking._id }).lean();
    targetParams = {
      trainNumber: booking.train?.trainNumber || trainNumber,
      journeyDate: booking.journeyDate,
      sourceStation: booking.fromStationCode,
      destinationStation: booking.toStationCode,
      bookingClass: booking.coachClass,
      currentWlPosition: wlEntry?.queueNumber || Number(currentWlPosition) || 1,
    };
  }

  if (!targetParams.trainNumber || !targetParams.journeyDate || !targetParams.sourceStation || !targetParams.destinationStation || !targetParams.bookingClass || !targetParams.currentWlPosition) {
    throw new AppError('Missing required prediction fields.', 400, 'MISSING_PREDICTION_PARAMS');
  }

  const liveCtx = await gatherLiveTrainContext(targetParams);
  const startMs = Date.now();

  const payload = {
    train_number: String(targetParams.trainNumber),
    journey_date: targetParams.journeyDate,
    source_station: targetParams.sourceStation,
    destination_station: targetParams.destinationStation,
    booking_class: targetParams.bookingClass,
    current_wl_position: Number(targetParams.currentWlPosition),
    ...(liveCtx.occupancyRatio !== null && liveCtx.occupiedSeats > 0
      ? { occupancy_ratio: Math.min(1, Math.max(0.5, liveCtx.occupancyRatio)) }
      : {}),
    ...(liveCtx.historicalCancellations !== null
      ? { historical_cancellation_count: liveCtx.historicalCancellations }
      : {}),
    ...(liveCtx.bookingCount !== null ? { booking_count: liveCtx.bookingCount } : {}),
  };

  try {
    const prediction = await callAiService('POST', '/predict/confirmation', payload);
    const latencyMs = Date.now() - startMs;

    await logPrediction({
      predictionType: 'CONFIRMATION_PROBABILITY',
      userId,
      bookingId,
      trainNumber: targetParams.trainNumber,
      sourceStation: targetParams.sourceStation,
      destinationStation: targetParams.destinationStation,
      bookingClass: targetParams.bookingClass,
      journeyDate: targetParams.journeyDate,
      inputSummary: { wlPosition: targetParams.currentWlPosition },
      outputSummary: {
        probability: prediction.confirmation_probability,
        category: prediction.category,
        trend: prediction.estimated_trend,
      },
      modelUsed: prediction.model_used,
      modelVersion: prediction.model_version,
      latencyMs,
    });

    return {
      ...prediction,
      live_context: {
        total_seats_in_class: liveCtx.totalSeats,
        currently_occupied_seats: liveCtx.occupiedSeats,
      },
    };
  } catch (err) {
    await logPrediction({
      predictionType: 'CONFIRMATION_PROBABILITY',
      userId,
      bookingId,
      trainNumber: targetParams.trainNumber,
      sourceStation: targetParams.sourceStation,
      destinationStation: targetParams.destinationStation,
      bookingClass: targetParams.bookingClass,
      journeyDate: targetParams.journeyDate,
      status: 'ERROR',
      errorMessage: err.message,
    });
    throw err;
  }
}

export async function predictWaitlistMovement({ userId, bookingId = null, ...params }) {
  let resolved = { ...params };
  if (bookingId) {
    const booking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate('train', 'trainNumber')
      .lean();
    if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    const wl = await WaitingQueue.findOne({ booking: booking._id }).lean();
    resolved = {
      trainNumber: booking.train?.trainNumber,
      journeyDate: booking.journeyDate,
      sourceStation: booking.fromStationCode,
      destinationStation: booking.toStationCode,
      bookingClass: booking.coachClass,
      currentWlPosition: wl?.queueNumber || 1,
    };
  }

  const startMs = Date.now();
  const data = await callAiService('POST', '/predict/waitlist-trend', {
    train_number: String(resolved.trainNumber),
    journey_date: resolved.journeyDate,
    source_station: resolved.sourceStation,
    destination_station: resolved.destinationStation,
    booking_class: resolved.bookingClass,
    current_wl_position: Number(resolved.currentWlPosition),
  });

  await logPrediction({
    predictionType: 'WAITLIST_TREND',
    userId,
    bookingId,
    trainNumber: resolved.trainNumber,
    sourceStation: resolved.sourceStation,
    destinationStation: resolved.destinationStation,
    bookingClass: resolved.bookingClass,
    journeyDate: resolved.journeyDate,
    inputSummary: { wlPosition: resolved.currentWlPosition },
    outputSummary: {
      probability: data.confirmation_probability,
      projectedFinal: data.projected_final_position,
    },
    modelUsed: data.model_used,
    modelVersion: data.model_version,
    latencyMs: Date.now() - startMs,
  });

  const history = await PredictionLog.find({
    user: userId,
    predictionType: { $in: ['CONFIRMATION_PROBABILITY', 'WAITLIST_TREND'] },
    status: 'SUCCESS',
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .select('trainNumber sourceStation destinationStation bookingClass journeyDate outputSummary modelVersion createdAt')
    .lean();

  return { ...data, prediction_history: history };
}

export async function predictPassengerDemand({
  userId,
  trainNumber = '22101',
  sourceStation,
  destinationStation,
  startDate,
  daysAhead = 7,
  bookingClass = '3A',
}) {
  const startMs = Date.now();
  const data = await callAiService('POST', '/predict/demand', {
    train_number: String(trainNumber),
    source_station: sourceStation,
    destination_station: destinationStation,
    start_date: startDate,
    days_ahead: Number(daysAhead),
    booking_class: bookingClass,
  });

  await logPrediction({
    predictionType: 'PASSENGER_DEMAND',
    userId,
    trainNumber,
    sourceStation,
    destinationStation,
    bookingClass,
    journeyDate: startDate,
    inputSummary: { daysAhead },
    outputSummary: { avgIndex: Math.round(data.forecasts.reduce((a, b) => a + b.demand_index, 0) / Math.max(1, data.forecasts.length)) },
    modelUsed: data.model_used,
    modelVersion: data.model_version,
    latencyMs: Date.now() - startMs,
  });

  return data;
}

export async function forecastAvailability({
  userId,
  trainNumber = '22101',
  sourceStation,
  destinationStation,
  bookingClass = '3A',
  startDate,
  daysAhead = 7,
}) {
  const liveCtx = await gatherLiveTrainContext({
    trainNumber,
    journeyDate: startDate,
    sourceStation,
    destinationStation,
    bookingClass,
  });

  const startMs = Date.now();
  const data = await callAiService('POST', '/predict/availability-forecast', {
    train_number: String(trainNumber),
    source_station: sourceStation,
    destination_station: destinationStation,
    booking_class: bookingClass,
    total_seats_in_class: liveCtx.totalSeats,
    current_occupied_seats: liveCtx.occupiedSeats,
    start_date: startDate,
    days_ahead: Number(daysAhead),
  });

  await logPrediction({
    predictionType: 'AVAILABILITY_FORECAST',
    userId,
    trainNumber,
    sourceStation,
    destinationStation,
    bookingClass,
    journeyDate: startDate,
    inputSummary: { totalCapacity: liveCtx.totalSeats, liveOccupied: liveCtx.occupiedSeats },
    outputSummary: { firstDayPredictedFree: data.forecasts?.[0]?.predicted_available_seats },
    modelUsed: 'random_forest_regressor',
    modelVersion: '2.1.0',
    latencyMs: Date.now() - startMs,
  });

  return data;
}

/**
 * AI-Based Travel Recommendations:
 * Combines live Part 1 direct trains, 1-hop connecting routes, budget constraints,
 * duration, and ML confirmation/demand scoring.
 */
export async function recommendTravelOptions({
  userId,
  sourceStation,
  destinationStation,
  journeyDate,
  budget = null,
  preferredClass = '',
  maxDurationMinutes = null,
}) {
  if (!sourceStation || !destinationStation || !journeyDate) {
    throw new AppError('Source, destination, and journey date are required.', 400, 'MISSING_RECOMMENDATION_PARAMS');
  }

  const src = sourceStation.toUpperCase().trim();
  const dst = destinationStation.toUpperCase().trim();
  const maxBudget = budget ? Number(budget) : null;
  const maxDur = maxDurationMinutes ? Number(maxDurationMinutes) : null;
  const prefCls = preferredClass ? preferredClass.toUpperCase().trim() : '';

  const directSearch = await searchTrains({
    fromCode: src,
    toCode: dst,
    journeyDate,
    sortBy: 'fare',
  });

  const directOptions = [];
  for (const train of directSearch.trains) {
    for (const clsObj of train.classAvailability) {
      if (prefCls && clsObj.coachClass !== prefCls) continue;
      if (maxDur && train.durationMinutes > maxDur) continue;

      let aiScore = 0;
      let explanation = '';
      let confirmationEstimate = null;

      if (clsObj.availableSeats > 0) {
        aiScore += 55 + Math.min(20, clsObj.availableSeats);
        explanation = `${clsObj.availableSeats} confirmed seat(s) immediately available in ${clsObj.coachClass}.`;
      } else {
        // Query ML confirmation probability for waitlisted class
        try {
          const mlPred = await callAiService('POST', '/predict/confirmation', {
            train_number: train.trainNumber,
            journey_date: journeyDate,
            source_station: src,
            destination_station: dst,
            booking_class: clsObj.coachClass,
            current_wl_position: clsObj.waitingListCount + 1,
          });
          confirmationEstimate = mlPred.confirmation_probability;
          aiScore += Math.round(mlPred.confirmation_probability * 0.45);
          explanation = `Waitlist WL #${clsObj.waitingListCount + 1} with ~${mlPred.confirmation_probability}% (${mlPred.category}) ML confirmation probability.`;
        } catch {
          aiScore += 20;
          explanation = `Currently on Waiting List #${clsObj.waitingListCount + 1}.`;
        }
      }

      const withinBudget = !maxBudget || clsObj.fare <= maxBudget;
      if (withinBudget) {
        aiScore += maxBudget ? Math.round(((maxBudget - clsObj.fare) / maxBudget) * 20) + 15 : 15;
      } else {
        aiScore -= 25;
      }

      if (train.isMidJourney) {
        aiScore += 5;
        explanation += ' Utilizes dynamic mid-journey vacant segments.';
      }

      directOptions.push({
        optionType: 'DIRECT',
        trainId: train.trainId,
        trainNumber: train.trainNumber,
        trainName: train.trainName,
        trainType: train.trainType,
        coachClass: clsObj.coachClass,
        fare: clsObj.fare,
        withinBudget,
        departureTime: train.departureTime,
        arrivalTime: train.arrivalTime,
        durationMinutes: train.durationMinutes,
        durationLabel: train.durationLabel,
        availableSeats: clsObj.availableSeats,
        waitingListCount: clsObj.waitingListCount,
        confirmationProbability: confirmationEstimate,
        aiScore,
        explanation,
      });
    }
  }

  directOptions.sort((a, b) => b.aiScore - a.aiScore);

  // Discover 1-hop connecting routes when direct is sparse or for alternative routing
  const allRoutes = await TrainRoute.find({}).populate('train').lean();
  const connectingRoutes = [];

  for (const r1 of allRoutes) {
    if (!r1.train?.isActive) continue;
    const srcStop = r1.stops.find((s) => s.stationCode === src);
    if (!srcStop) continue;

    for (const hubStop of r1.stops) {
      if (hubStop.stopOrder <= srcStop.stopOrder) continue;
      const hubCode = hubStop.stationCode;
      if (hubCode === dst) continue;

      for (const r2 of allRoutes) {
        if (!r2.train?.isActive || String(r1.train._id) === String(r2.train._id)) continue;
        const leg2Start = r2.stops.find((s) => s.stationCode === hubCode);
        const leg2End = r2.stops.find((s) => s.stationCode === dst);
        if (!leg2Start || !leg2End || leg2Start.stopOrder >= leg2End.stopOrder) continue;

        const leg1Dist = Math.max(10, hubStop.distanceKm - srcStop.distanceKm);
        const leg2Dist = Math.max(10, leg2End.distanceKm - leg2Start.distanceKm);
        const leg1Cls = prefCls && r1.train.classes.includes(prefCls) ? prefCls : r1.train.classes[r1.train.classes.length - 1];
        const leg2Cls = prefCls && r2.train.classes.includes(prefCls) ? prefCls : r2.train.classes[r2.train.classes.length - 1];

        const leg1Fare = Math.round(leg1Dist * r1.train.baseFarePerKm * (CLASS_MULTIPLIERS[leg1Cls] || 1.2));
        const leg2Fare = Math.round(leg2Dist * r2.train.baseFarePerKm * (CLASS_MULTIPLIERS[leg2Cls] || 1.2));
        const combinedFare = leg1Fare + leg2Fare;

        const dur1 = computeDuration(
          srcStop.departureTime || srcStop.arrivalTime,
          hubStop.arrivalTime || hubStop.departureTime,
          srcStop.dayOffset,
          hubStop.dayOffset
        );
        const dur2 = computeDuration(
          leg2Start.departureTime || leg2Start.arrivalTime,
          leg2End.arrivalTime || leg2End.departureTime,
          leg2Start.dayOffset,
          leg2End.dayOffset
        );

        if (!maxBudget || combinedFare <= maxBudget * 1.15) {
          connectingRoutes.push({
            optionType: 'CONNECTING',
            hubStationCode: hubCode,
            hubStationName: hubStop.stationName,
            totalFare: combinedFare,
            withinBudget: !maxBudget || combinedFare <= maxBudget,
            estimatedTravelMinutes: dur1.minutes + dur2.minutes,
            legs: [
              {
                trainId: r1.train._id,
                trainNumber: r1.train.trainNumber,
                trainName: r1.train.name,
                from: src,
                to: hubCode,
                coachClass: leg1Cls,
                fare: leg1Fare,
                departureTime: srcStop.departureTime || srcStop.arrivalTime,
                arrivalTime: hubStop.arrivalTime || hubStop.departureTime,
              },
              {
                trainId: r2.train._id,
                trainNumber: r2.train.trainNumber,
                trainName: r2.train.name,
                from: hubCode,
                to: dst,
                coachClass: leg2Cls,
                fare: leg2Fare,
                departureTime: leg2Start.departureTime || leg2Start.arrivalTime,
                arrivalTime: leg2End.arrivalTime || leg2End.departureTime,
              },
            ],
            explanation: `1-stop connection via ${hubStop.stationName} (${hubCode}) combining ${r1.train.trainNumber} + ${r2.train.trainNumber}.`,
          });
        }
      }
    }
  }

  connectingRoutes.sort((a, b) => a.totalFare - b.totalFare);
  const budgetFriendly = [...directOptions].sort((a, b) => a.fare - b.fare).slice(0, 4);

  await logPrediction({
    predictionType: 'TRAVEL_RECOMMENDATION',
    userId,
    sourceStation: src,
    destinationStation: dst,
    bookingClass: prefCls || 'ANY',
    journeyDate,
    inputSummary: { budget: maxBudget, preferredClass: prefCls },
    outputSummary: {
      directCount: directOptions.length,
      connectingCount: connectingRoutes.length,
    },
    modelUsed: 'hybrid_route_scorer_ml',
    modelVersion: '2.1.0',
  });

  return {
    query: { sourceStation: src, destinationStation: dst, journeyDate, budget: maxBudget, preferredClass: prefCls },
    recommendedTrains: directOptions.slice(0, 6),
    budgetFriendlyOptions: budgetFriendly,
    connectingRoutes: connectingRoutes.slice(0, 4),
    disclaimer: 'Recommendations combine live Part 1 inventory with ML confirmation & demand estimates.',
  };
}

export async function getHistoricalAnalytics({ trainNumber = null, bookingClass = null } = {}) {
  const [aiAnalytics, liveTotalBookings, liveConfirmed, liveWaiting, liveCancelled, liveAllocs] =
    await Promise.all([
      callAiService('POST', '/analytics/historical', {
        ...(trainNumber ? { train_number: trainNumber } : {}),
        ...(bookingClass ? { booking_class: bookingClass } : {}),
      }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'CONFIRMED' }),
      Booking.countDocuments({ status: 'WAITING' }),
      Booking.countDocuments({ status: 'CANCELLED' }),
      SeatAllocation.countDocuments({ status: 'ACTIVE' }),
    ]);

  return {
    ...aiAnalytics,
    live_database_snapshot: {
      total_bookings: liveTotalBookings,
      confirmed_bookings: liveConfirmed,
      waiting_bookings: liveWaiting,
      cancelled_bookings: liveCancelled,
      active_seat_allocations: liveAllocs,
      live_cancellation_rate_pct:
        liveTotalBookings > 0 ? Number(((liveCancelled / liveTotalBookings) * 100).toFixed(1)) : 0,
    },
  };
}

export async function getAdminModelMetrics() {
  const [metrics, recentLogs] = await Promise.all([
    callAiService('GET', '/models/metrics'),
    PredictionLog.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .select('predictionType trainNumber sourceStation destinationStation bookingClass journeyDate outputSummary modelUsed modelVersion latencyMs status createdAt')
      .lean(),
  ]);

  const totalLogs = await PredictionLog.countDocuments();
  return {
    ...metrics,
    prediction_logs_count: totalLogs,
    recent_prediction_logs: recentLogs,
  };
}

export async function triggerModelRetrain() {
  return callAiService('POST', '/models/retrain', {});
}
