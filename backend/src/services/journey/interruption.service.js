import { Train } from '../../models/Train.js';
import { Booking } from '../../models/Booking.js';
import { JourneyInterruption } from '../../models/JourneyInterruption.js';
import { AppError } from '../../utils/AppError.js';
import { simulateTrainStatusUpdate } from './trainStatus.service.js';
import { findAlternativeTrains } from './alternativeTrains.service.js';
import { createAndEmitNotification } from '../notification.service.js';
import { emitJourneyInterruption } from '../../config/socket.js';

export async function createAndBroadcastInterruption({
  trainId,
  journeyDate,
  interruptionType = 'TRAIN_DELAY',
  severity = 'HIGH',
  reason,
  affectedStationCodes = [],
  delayMinutes = 0,
  revisedEstimatedArrival = '',
}) {
  if (!trainId || !journeyDate || !reason) {
    throw new AppError(
      'trainId, journeyDate, and reason are required for interruption reporting.',
      400,
      'MISSING_INTERRUPTION_PARAMS'
    );
  }

  const train = await Train.findById(trainId).lean();
  if (!train) {
    throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');
  }

  // Find affected passengers from Part 1 Bookings WITHOUT modifying/cancelling their tickets
  const affectedBookings = await Booking.find({
    train: train._id,
    journeyDate,
    status: { $in: ['CONFIRMED', 'WAITING'] },
  })
    .select('_id user pnr fromStationCode toStationCode')
    .lean();

  const affectedUserIds = [...new Set(affectedBookings.map((b) => String(b.user)))];

  const interruption = await JourneyInterruption.create({
    train: train._id,
    trainNumber: train.trainNumber,
    trainName: train.name,
    journeyDate,
    interruptionType,
    severity,
    reason,
    affectedStationCodes: affectedStationCodes.map((s) => s.toUpperCase()),
    delayMinutes: Number(delayMinutes || 0),
    revisedEstimatedArrival,
    affectedUserIds,
    affectedBookingsCount: affectedBookings.length,
    status: 'ACTIVE',
    history: [
      {
        timestamp: new Date(),
        action: 'CREATED',
        notes: `${interruptionType} reported: ${reason}`,
      },
    ],
    isSimulated: true,
  });

  // Sync simulated TrainStatus if delay or cancellation
  if (interruptionType === 'TRAIN_CANCELLED') {
    await simulateTrainStatusUpdate({
      trainId: train._id,
      journeyDate,
      delayMinutes: 0,
      runningState: 'CANCELLED',
      delayReason: reason,
    });
  } else if (Number(delayMinutes) > 0) {
    await simulateTrainStatusUpdate({
      trainId: train._id,
      journeyDate,
      delayMinutes: Number(delayMinutes),
      runningState: 'DELAYED',
      delayReason: reason,
    });
  }

  for (const uid of affectedUserIds) {
    emitJourneyInterruption(uid, interruption.toObject());
    await createAndEmitNotification({
      userId: uid,
      title: `Journey Interruption: ${train.trainNumber} (${interruptionType.replace(/_/g, ' ')})`,
      message: `${reason}. Check alternative trains in Journey Management.`,
      type: 'INTERRUPTION',
      actionUrl: `/journey/interruptions`,
    });
  }

  return interruption.toObject();
}

export async function listInterruptions({ userId, role }) {
  const filter =
    role === 'ADMIN' || role === 'STAFF'
      ? {}
      : { $or: [{ affectedUserIds: userId }, { status: 'ACTIVE' }] };

  return JourneyInterruption.find(filter).sort({ createdAt: -1 }).limit(30).lean();
}

export async function getInterruptionDetails(interruptionId) {
  const interruption = await JourneyInterruption.findById(interruptionId).lean();
  if (!interruption) {
    throw new AppError('Journey interruption not found.', 404, 'INTERRUPTION_NOT_FOUND');
  }

  let alternatives = [];
  if (interruption.affectedStationCodes?.length >= 2) {
    try {
      const alt = await findAlternativeTrains({
        fromCode: interruption.affectedStationCodes[0],
        toCode: interruption.affectedStationCodes[interruption.affectedStationCodes.length - 1],
        journeyDate: interruption.journeyDate,
      });
      alternatives = alt.alternatives.slice(0, 5);
    } catch {
      alternatives = [];
    }
  }

  return { interruption, alternativeSuggestions: alternatives };
}
