import { Train } from '../../models/Train.js';
import { TrainRoute } from '../../models/TrainRoute.js';
import { Booking } from '../../models/Booking.js';
import { JourneyConnection } from '../../models/JourneyConnection.js';
import { AppError } from '../../utils/AppError.js';
import { getOrInitTrainStatus } from './trainStatus.service.js';
import { findAlternativeTrains } from './alternativeTrains.service.js';
import { createAndEmitNotification } from '../notification.service.js';

function hhmmToMins(str) {
  const [h, m] = String(str || '00:00').split(':').map(Number);
  return h * 60 + m;
}

function computeTransferMinutes(arrivalStr, departureStr) {
  let diff = hhmmToMins(departureStr) - hhmmToMins(arrivalStr);
  if (diff < -120) diff += 1440; // overnight transfer
  return diff;
}

export function classifyTransferRisk(estimatedTransferMinutes) {
  if (estimatedTransferMinutes < 20) return 'HIGH';
  if (estimatedTransferMinutes < 45) return 'MEDIUM';
  return 'LOW';
}

export async function createJourneyConnection({
  userId,
  firstBookingId = null,
  secondBookingId = null,
  firstTrainId,
  secondTrainId,
  transferStationCode,
  journeyDate,
  fromCode = null,
  toCode = null,
}) {
  let leg1Info = null;
  let leg2Info = null;
  const hubUpper = String(transferStationCode).toUpperCase().trim();

  if (firstBookingId) {
    const b1 = await Booking.findOne({ _id: firstBookingId, user: userId }).populate('train').lean();
    if (!b1) throw new AppError('First booking not found.', 404, 'BOOKING_NOT_FOUND');
    leg1Info = {
      booking: b1._id,
      train: b1.train._id,
      trainNumber: b1.train.trainNumber,
      trainName: b1.train.name,
      journeyDate: b1.journeyDate,
      fromCode: b1.fromStationCode,
      toCode: b1.toStationCode,
      scheduledArrival: b1.arrivalTime,
    };
  } else {
    const [t1, r1] = await Promise.all([
      Train.findById(firstTrainId).lean(),
      TrainRoute.findOne({ train: firstTrainId }).lean(),
    ]);
    if (!t1 || !r1) throw new AppError('First train not found.', 404, 'TRAIN_NOT_FOUND');
    const hubStop1 = r1.stops.find((s) => s.stationCode === hubUpper);
    const startStop1 = fromCode
      ? r1.stops.find((s) => s.stationCode === fromCode.toUpperCase())
      : r1.stops[0];
    if (!hubStop1 || !startStop1 || startStop1.stopOrder >= hubStop1.stopOrder) {
      throw new AppError(`First train ${t1.trainNumber} cannot reach ${hubUpper}.`, 400, 'INVALID_CONNECTION');
    }
    leg1Info = {
      booking: null,
      train: t1._id,
      trainNumber: t1.trainNumber,
      trainName: t1.name,
      journeyDate,
      fromCode: startStop1.stationCode,
      toCode: hubUpper,
      scheduledArrival: hubStop1.arrivalTime || hubStop1.departureTime,
    };
  }

  if (secondBookingId) {
    const b2 = await Booking.findOne({ _id: secondBookingId, user: userId }).populate('train').lean();
    if (!b2) throw new AppError('Second booking not found.', 404, 'BOOKING_NOT_FOUND');
    leg2Info = {
      booking: b2._id,
      train: b2.train._id,
      trainNumber: b2.train.trainNumber,
      trainName: b2.train.name,
      journeyDate: b2.journeyDate,
      fromCode: b2.fromStationCode,
      toCode: b2.toStationCode,
      scheduledDeparture: b2.departureTime,
    };
  } else {
    const [t2, r2] = await Promise.all([
      Train.findById(secondTrainId).lean(),
      TrainRoute.findOne({ train: secondTrainId }).lean(),
    ]);
    if (!t2 || !r2) throw new AppError('Second train not found.', 404, 'TRAIN_NOT_FOUND');
    const hubStop2 = r2.stops.find((s) => s.stationCode === hubUpper);
    const endStop2 = toCode
      ? r2.stops.find((s) => s.stationCode === toCode.toUpperCase())
      : r2.stops[r2.stops.length - 1];
    if (!hubStop2 || !endStop2 || hubStop2.stopOrder >= endStop2.stopOrder) {
      throw new AppError(`Second train ${t2.trainNumber} cannot depart from ${hubUpper}.`, 400, 'INVALID_CONNECTION');
    }
    leg2Info = {
      booking: null,
      train: t2._id,
      trainNumber: t2.trainNumber,
      trainName: t2.name,
      journeyDate: leg1Info.journeyDate,
      fromCode: hubUpper,
      toCode: endStop2.stationCode,
      scheduledDeparture: hubStop2.departureTime || hubStop2.arrivalTime,
    };
  }

  // Pull live simulated status for both legs
  const [st1, st2] = await Promise.all([
    getOrInitTrainStatus(leg1Info.train, leg1Info.journeyDate),
    getOrInitTrainStatus(leg2Info.train, leg2Info.journeyDate),
  ]);

  const stop1Status = st1.stopsStatus.find((s) => s.stationCode === hubUpper);
  const stop2Status = st2.stopsStatus.find((s) => s.stationCode === hubUpper);

  const estArrival1 = stop1Status?.estimatedArrival || leg1Info.scheduledArrival;
  const estDeparture2 = stop2Status?.estimatedDeparture || leg2Info.scheduledDeparture;

  const scheduledTransferMinutes = computeTransferMinutes(
    leg1Info.scheduledArrival,
    leg2Info.scheduledDeparture
  );
  const estimatedTransferMinutes = computeTransferMinutes(estArrival1, estDeparture2);
  const riskLevel = classifyTransferRisk(estimatedTransferMinutes);

  const alertMessage =
    riskLevel === 'HIGH'
      ? `Critical connection risk! Only ${estimatedTransferMinutes} mins remaining at ${hubUpper}.`
      : riskLevel === 'MEDIUM'
      ? `Tight transfer window (${estimatedTransferMinutes} mins) at ${hubUpper}. Monitor closely.`
      : `Comfortable transfer buffer (${estimatedTransferMinutes} mins) at ${hubUpper}.`;

  const connection = await JourneyConnection.create({
    user: userId,
    firstLeg: { ...leg1Info, estimatedArrival: estArrival1 },
    secondLeg: { ...leg2Info, estimatedDeparture: estDeparture2 },
    transferStationCode: hubUpper,
    scheduledTransferMinutes,
    estimatedTransferMinutes,
    riskLevel,
    alertMessage,
    alertSent: riskLevel !== 'LOW',
    lastEvaluatedAt: new Date(),
  });

  if (riskLevel !== 'LOW') {
    await createAndEmitNotification({
      userId,
      title: `Connecting Journey Risk (${riskLevel}) at ${hubUpper}`,
      message: alertMessage,
      type: 'CONNECTION_ALERT',
      actionUrl: '/journey/connections',
    });
  }

  return connection.toObject();
}

export async function listUserConnections(userId) {
  const list = await JourneyConnection.find({ user: userId }).sort({ createdAt: -1 }).lean();
  const enriched = [];
  for (const conn of list) {
    let alternatives = [];
    if (conn.riskLevel !== 'LOW') {
      try {
        const alt = await findAlternativeTrains({
          fromCode: conn.transferStationCode,
          toCode: conn.secondLeg.toCode,
          journeyDate: conn.secondLeg.journeyDate,
          sortBy: 'earliest_departure',
        });
        alternatives = alt.alternatives.slice(0, 3);
      } catch {
        alternatives = [];
      }
    }
    enriched.push({ ...conn, alternativeSuggestions: alternatives });
  }
  return enriched;
}

export async function getConnectionById(userId, connectionId) {
  const conn = await JourneyConnection.findOne({ _id: connectionId, user: userId }).lean();
  if (!conn) throw new AppError('Journey connection not found.', 404, 'CONNECTION_NOT_FOUND');

  let alternativeSuggestions = [];
  try {
    const alt = await findAlternativeTrains({
      fromCode: conn.transferStationCode,
      toCode: conn.secondLeg.toCode,
      journeyDate: conn.secondLeg.journeyDate,
      sortBy: 'earliest_departure',
    });
    alternativeSuggestions = alt.alternatives.slice(0, 4);
  } catch {
    alternativeSuggestions = [];
  }

  return { connection: conn, alternativeSuggestions };
}
