import { Train } from '../../models/Train.js';
import { TrainRoute } from '../../models/TrainRoute.js';
import { Coach } from '../../models/Coach.js';
import { Booking } from '../../models/Booking.js';
import { PlatformInformation } from '../../models/PlatformInformation.js';
import { AppError } from '../../utils/AppError.js';

export async function getOrInitPlatformInfo(trainId, stationCode = null) {
  const [train, route, coaches] = await Promise.all([
    Train.findById(trainId).lean(),
    TrainRoute.findOne({ train: trainId }).lean(),
    Coach.find({ train: trainId }).sort({ coachOrder: 1 }).lean(),
  ]);

  if (!train || !route) {
    throw new AppError('Train or route not found.', 404, 'TRAIN_NOT_FOUND');
  }

  const targetStop = stationCode
    ? route.stops.find((s) => s.stationCode === stationCode.toUpperCase())
    : route.stops[0];

  if (!targetStop) {
    throw new AppError(
      `Station ${stationCode} is not on train ${train.trainNumber} route.`,
      400,
      'STATION_NOT_ON_ROUTE'
    );
  }

  let pfDoc = await PlatformInformation.findOne({
    train: trainId,
    stationCode: targetStop.stationCode,
  }).lean();

  if (!pfDoc) {
    const coachSequence = ['ENG', ...coaches.map((c) => c.coachCode)];
    const coachPositions = coaches.map((c, idx) => ({
      coachCode: c.coachCode,
      coachClass: c.coachClass,
      positionFromEngine: idx + 1,
      distanceMetersFromFront: (idx + 1) * 24,
    }));

    pfDoc = await PlatformInformation.create({
      train: train._id,
      trainNumber: train.trainNumber,
      stationCode: targetStop.stationCode,
      stationName: targetStop.stationName,
      platformNumber: targetStop.platform || 1,
      coachSequence,
      coachPositions,
      boardingNotes: `Engine arrives at front of Platform ${targetStop.platform || 1}. Coaches follow in sequence.`,
      isSimulated: true,
      lastUpdatedAt: new Date(),
    });
    pfDoc = pfDoc.toObject();
  }

  return {
    train: {
      _id: train._id,
      trainNumber: train.trainNumber,
      name: train.name,
      type: train.type,
    },
    stops: route.stops.map((s) => ({
      stationCode: s.stationCode,
      stationName: s.stationName,
      platform: s.platform,
    })),
    platformInfo: pfDoc,
  };
}

export async function getCoachFinderData({ trainId, stationCode = null, bookingId = null, userId = null }) {
  const data = await getOrInitPlatformInfo(trainId, stationCode);
  let passengerHighlight = null;

  if (bookingId && userId) {
    const booking = await Booking.findOne({ _id: bookingId, user: userId }).lean();
    if (booking && String(booking.train) === String(trainId)) {
      const assignedCoaches = [
        ...new Set(booking.passengers.map((p) => p.assignedCoachCode).filter(Boolean)),
      ];
      passengerHighlight = {
        pnr: booking.pnr,
        coachClass: booking.coachClass,
        assignedCoaches,
        seats: booking.passengers.map((p) => ({
          name: p.name,
          seatLabel: p.assignedSeatLabel,
          berthType: p.assignedBerthType,
          coachCode: p.assignedCoachCode,
        })),
      };
    }
  }

  return {
    ...data,
    passengerHighlight,
  };
}
