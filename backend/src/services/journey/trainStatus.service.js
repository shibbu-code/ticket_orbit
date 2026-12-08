import { Train } from '../../models/Train.js';
import { TrainRoute } from '../../models/TrainRoute.js';
import { TrainStatus } from '../../models/TrainStatus.js';
import { Booking } from '../../models/Booking.js';
import { PlatformInformation } from '../../models/PlatformInformation.js';
import { JourneyConnection } from '../../models/JourneyConnection.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';
import {
  emitPlatformUpdated,
  emitTrainDelayAlert,
  emitTrainStatusUpdate,
} from '../../config/socket.js';

export function addMinutesToHHMM(timeStr, addMinutes) {
  if (!timeStr) return null;
  const [h, m] = timeStr.split(':').map(Number);
  const total = (h * 60 + m + addMinutes + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

export async function getOrInitTrainStatus(trainId, journeyDate) {
  if (!journeyDate) {
    throw new AppError('Journey date is required.', 400, 'MISSING_DATE');
  }

  let statusDoc = await TrainStatus.findOne({ train: trainId, journeyDate }).lean();
  if (statusDoc) return statusDoc;

  const [train, route] = await Promise.all([
    Train.findById(trainId).lean(),
    TrainRoute.findOne({ train: trainId }).lean(),
  ]);

  if (!train || !route) {
    throw new AppError('Train or route not found.', 404, 'TRAIN_NOT_FOUND');
  }

  const stopsStatus = route.stops.map((s, idx) => ({
    stationCode: s.stationCode,
    stationName: s.stationName,
    stopOrder: s.stopOrder,
    scheduledArrival: s.arrivalTime,
    estimatedArrival: s.arrivalTime,
    scheduledDeparture: s.departureTime,
    estimatedDeparture: s.departureTime,
    delayMinutes: 0,
    status: idx === 0 ? 'DEPARTED' : 'UPCOMING',
    platform: s.platform || 1,
  }));

  statusDoc = await TrainStatus.create({
    train: train._id,
    trainNumber: train.trainNumber,
    journeyDate,
    runningState: 'ON_TIME',
    delayMinutes: 0,
    currentStationCode: route.stops[0].stationCode,
    currentStationName: route.stops[0].stationName,
    nextStationCode: route.stops[1]?.stationCode || '',
    stopsStatus,
    statusHistory: [
      {
        updatedAt: new Date(),
        runningState: 'ON_TIME',
        delayMinutes: 0,
        currentStationCode: route.stops[0].stationCode,
        message: 'Simulated telemetry initialized — running on schedule.',
      },
    ],
    isSimulated: true,
    lastUpdatedAt: new Date(),
  });

  return statusDoc.toObject();
}

export async function getTrainStatusHistory(trainId, journeyDate) {
  const statusDoc = await getOrInitTrainStatus(trainId, journeyDate);
  return {
    trainId,
    trainNumber: statusDoc.trainNumber,
    journeyDate: statusDoc.journeyDate,
    history: statusDoc.statusHistory || [],
    isSimulated: statusDoc.isSimulated,
  };
}

export async function simulateTrainStatusUpdate({
  trainId,
  journeyDate,
  delayMinutes = 0,
  runningState = null,
  currentStationCode = null,
  delayReason = '',
  platformOverride = null,
}) {
  await getOrInitTrainStatus(trainId, journeyDate);
  const statusDoc = await TrainStatus.findOne({ train: trainId, journeyDate });
  const train = await Train.findById(trainId).lean();

  const delay = Math.max(0, Number(delayMinutes));
  const nextState =
    runningState ||
    (delay > 0 ? 'DELAYED' : 'ON_TIME');

  statusDoc.delayMinutes = delay;
  statusDoc.runningState = nextState;
  statusDoc.delayReason = delayReason || (delay > 0 ? 'Simulated operational congestion on corridor' : '');

  let currIdx = 0;
  if (currentStationCode) {
    const foundIdx = statusDoc.stopsStatus.findIndex(
      (s) => s.stationCode === currentStationCode.toUpperCase()
    );
    if (foundIdx !== -1) currIdx = foundIdx;
  }

  const currStop = statusDoc.stopsStatus[currIdx];
  if (currStop) {
    statusDoc.currentStationCode = currStop.stationCode;
    statusDoc.currentStationName = currStop.stationName;
    statusDoc.nextStationCode = statusDoc.stopsStatus[currIdx + 1]?.stationCode || '';
  }

  statusDoc.stopsStatus = statusDoc.stopsStatus.map((s, idx) => {
    const stopObj = s.toObject ? s.toObject() : { ...s };
    const isUpcoming = idx >= currIdx;
    const appliedDelay = isUpcoming ? delay : 0;
    let pf = stopObj.platform;
    if (platformOverride && platformOverride.stationCode?.toUpperCase() === stopObj.stationCode) {
      pf = Number(platformOverride.platformNumber);
    }
    return {
      ...stopObj,
      delayMinutes: appliedDelay,
      estimatedArrival:
        nextState === 'CANCELLED'
          ? null
          : addMinutesToHHMM(stopObj.scheduledArrival, appliedDelay),
      estimatedDeparture:
        nextState === 'CANCELLED'
          ? null
          : addMinutesToHHMM(stopObj.scheduledDeparture, appliedDelay),
      status:
        nextState === 'CANCELLED'
          ? 'CANCELLED'
          : idx < currIdx
          ? 'DEPARTED'
          : delay > 0
          ? 'DELAYED'
          : 'UPCOMING',
      platform: pf,
    };
  });

  const summaryMsg =
    nextState === 'CANCELLED'
      ? `Train ${train.trainNumber} marked CANCELLED for ${journeyDate}. ${statusDoc.delayReason}`
      : delay > 0
      ? `Train ${train.trainNumber} delayed by ${delay} mins near ${statusDoc.currentStationCode}. ${statusDoc.delayReason}`
      : `Train ${train.trainNumber} is running ON TIME near ${statusDoc.currentStationCode}.`;

  statusDoc.statusHistory.unshift({
    updatedAt: new Date(),
    runningState: nextState,
    delayMinutes: delay,
    currentStationCode: statusDoc.currentStationCode,
    message: summaryMsg,
  });
  statusDoc.lastUpdatedAt = new Date();
  await statusDoc.save();

  // Sync PlatformInformation if overridden
  if (platformOverride?.stationCode && platformOverride?.platformNumber) {
    await PlatformInformation.findOneAndUpdate(
      { train: trainId, stationCode: platformOverride.stationCode.toUpperCase() },
      {
        $set: {
          platformNumber: Number(platformOverride.platformNumber),
          lastUpdatedAt: new Date(),
        },
      }
    );
    emitPlatformUpdated(trainId, {
      stationCode: platformOverride.stationCode.toUpperCase(),
      platformNumber: Number(platformOverride.platformNumber),
    });
  }

  // Emit real-time trainStatusUpdated
  emitTrainStatusUpdate(trainId, journeyDate, statusDoc.toObject());

  // Notify affected passengers on this train & date (never altering bookings)
  const affectedBookings = await Booking.find({
    train: trainId,
    journeyDate,
    status: { $in: ['CONFIRMED', 'WAITING'] },
  })
    .select('_id user pnr')
    .lean();

  const notifiedUsers = new Set();
  for (const b of affectedBookings) {
    const uid = String(b.user);
    if (notifiedUsers.has(uid)) continue;
    notifiedUsers.add(uid);

    if (delay > 0 || nextState === 'CANCELLED') {
      emitTrainDelayAlert(uid, {
        trainId,
        trainNumber: train.trainNumber,
        journeyDate,
        delayMinutes: delay,
        runningState: nextState,
        message: summaryMsg,
      });

      await createAndEmitNotification({
        userId: uid,
        title:
          nextState === 'CANCELLED'
            ? `Train ${train.trainNumber} Cancelled Alert`
            : `Delay Alert: Train ${train.trainNumber} (+${delay}m)`,
        message: `${summaryMsg} (PNR ${b.pnr})`,
        type: nextState === 'CANCELLED' ? 'INTERRUPTION' : 'TRAIN_DELAY',
        relatedBooking: b._id,
        pnr: b.pnr,
        actionUrl: `/journey/live-status?trainId=${trainId}&date=${journeyDate}`,
      });
    }
  }

  // Re-evaluate Connecting Journeys referencing this train/date
  const impactedConns = await JourneyConnection.find({
    $or: [
      { 'firstLeg.train': trainId, 'firstLeg.journeyDate': journeyDate },
      { 'secondLeg.train': trainId, 'secondLeg.journeyDate': journeyDate },
    ],
  });

  for (const conn of impactedConns) {
    const firstIsUpdated = String(conn.firstLeg.train) === String(trainId);
    if (firstIsUpdated) {
      const stopMatch = statusDoc.stopsStatus.find(
        (s) => s.stationCode === conn.transferStationCode
      );
      if (stopMatch?.estimatedArrival) {
        conn.firstLeg.estimatedArrival = stopMatch.estimatedArrival;
      }
      const newEstTransfer = conn.scheduledTransferMinutes - delay;
      conn.estimatedTransferMinutes = newEstTransfer;
      conn.riskLevel =
        newEstTransfer < 20 ? 'HIGH' : newEstTransfer < 45 ? 'MEDIUM' : 'LOW';
      conn.lastEvaluatedAt = new Date();
      if (conn.riskLevel !== 'LOW') {
        conn.alertSent = true;
        conn.alertMessage = `Delay of ${delay}m on ${conn.firstLeg.trainNumber} leaves ${newEstTransfer} mins at ${conn.transferStationCode}.`;
        await createAndEmitNotification({
          userId: conn.user,
          title: `Connection Risk (${conn.riskLevel}) at ${conn.transferStationCode}`,
          message: conn.alertMessage,
          type: 'CONNECTION_ALERT',
          actionUrl: '/journey/connections',
        });
      }
      await conn.save();
    }
  }

  return statusDoc.toObject();
}
