import crypto from 'crypto';
import QRCode from 'qrcode';
import { Booking } from '../models/Booking.js';
import { Train } from '../models/Train.js';
import { Coach } from '../models/Coach.js';
import { runInTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { CLASS_MULTIPLIERS, getHigherClasses } from '../utils/segmentHelpers.js';
import {
  allocateSeatsAtomically,
  findAvailableSeatsForSegment,
  releaseAllocationsForBooking,
} from './seatAllocation.service.js';
import {
  notifyPromotedPassengers,
  processEligibleWaitingQueue,
  selectBestAvailableSeats,
} from './waitingQueue.service.js';
import { createAndEmitNotification } from './notification.service.js';
import { emitTrainAvailabilityUpdate } from '../config/socket.js';

export async function registerUpgradePreference({ userId, bookingId, optedIn = true, targetClasses = [] }) {
  const booking = await Booking.findOne({ _id: bookingId, user: userId });
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }
  if (booking.status !== 'CONFIRMED') {
    throw new AppError('Only confirmed bookings can register for seat upgrades.', 400, 'NOT_CONFIRMED');
  }

  const higher = getHigherClasses(booking.coachClass);
  if (higher.length === 0) {
    throw new AppError('This booking is already in the highest travel class.', 400, 'ALREADY_HIGHEST_CLASS');
  }

  const validTargets = targetClasses.length
    ? targetClasses.filter((c) => higher.includes(c))
    : higher;

  booking.upgradePreference.optedIn = Boolean(optedIn);
  booking.upgradePreference.targetClasses = validTargets;
  booking.upgradePreference.status = optedIn ? 'MONITORING' : 'NONE';
  if (!optedIn) {
    booking.upgradePreference.pendingOffer = {};
  }
  await booking.save();

  if (optedIn) {
    await scanUpgradeOffersForBooking(booking._id);
  }

  return Booking.findById(booking._id).populate('train', 'trainNumber name type').lean();
}

export async function scanUpgradeOffersForBooking(bookingId) {
  const booking = await Booking.findById(bookingId);
  if (
    !booking ||
    booking.status !== 'CONFIRMED' ||
    !booking.upgradePreference?.optedIn ||
    booking.upgradePreference?.status === 'UPGRADED'
  ) {
    return null;
  }

  const train = await Train.findById(booking.train).lean();
  const coaches = await Coach.find({ train: booking.train }).lean();
  const targets =
    booking.upgradePreference.targetClasses?.length > 0
      ? booking.upgradePreference.targetClasses
      : getHigherClasses(booking.coachClass);

  for (const targetClass of targets) {
    if (!train.classes.includes(targetClass)) continue;
    const availSeats = await findAvailableSeatsForSegment({
      trainId: booking.train,
      journeyDate: booking.journeyDate,
      coachClass: targetClass,
      fromIndex: booking.fromIndex,
      toIndex: booking.toIndex,
    });

    if (availSeats.length >= booking.passengers.length) {
      const chosen = selectBestAvailableSeats(availSeats, booking.passengers);
      if (!chosen) continue;

      const targetCoach = coaches.find((c) => c.coachClass === targetClass);
      const targetMult = targetCoach?.fareMultiplier || CLASS_MULTIPLIERS[targetClass] || 2.0;
      const newTotalFare = Math.round(
        booking.distanceKm * train.baseFarePerKm * targetMult * booking.passengers.length
      );
      // Offer a 25% smart-upgrade discount on the fare difference
      const rawDiff = Math.max(0, newTotalFare - booking.totalFare);
      const additionalFare = Math.round(rawDiff * 0.75);

      const offerId = `UPG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      booking.upgradePreference.status = 'OFFER_AVAILABLE';
      booking.upgradePreference.pendingOffer = {
        offerId,
        fromClass: booking.coachClass,
        toClass: targetClass,
        newCoachCode: chosen[0].coachCode,
        newSeatIds: chosen.map((s) => s._id),
        newSeatLabels: chosen.map((s) => s.seatLabel),
        additionalFare,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };
      await booking.save();

      await createAndEmitNotification({
        userId: booking.user,
        title: `Seat Upgrade Available (${booking.coachClass} → ${targetClass})`,
        message: `PNR ${booking.pnr} qualifies for an upgrade to ${chosen.map((s) => s.seatLabel).join(', ')} for only ₹${additionalFare} extra.`,
        type: 'UPGRADE_OFFER',
        relatedBooking: booking._id,
        pnr: booking.pnr,
        actionUrl: '/seat-upgrade',
      });

      return booking;
    }
  }

  return booking;
}

export async function scanAndGenerateUpgradeOffers({ trainId, journeyDate }) {
  const bookings = await Booking.find({
    train: trainId,
    journeyDate,
    status: 'CONFIRMED',
    'upgradePreference.optedIn': true,
    'upgradePreference.status': 'MONITORING',
  }).select('_id');

  const updated = [];
  for (const b of bookings) {
    const res = await scanUpgradeOffersForBooking(b._id);
    if (res?.upgradePreference?.status === 'OFFER_AVAILABLE') {
      updated.push(res);
    }
  }
  return updated;
}

export async function getUserUpgradeDashboard(userId) {
  // Refresh monitoring bookings dynamically
  const monitoring = await Booking.find({
    user: userId,
    status: 'CONFIRMED',
    'upgradePreference.optedIn': true,
    'upgradePreference.status': { $in: ['MONITORING', 'OFFER_AVAILABLE'] },
  }).select('_id');

  for (const b of monitoring) {
    await scanUpgradeOffersForBooking(b._id);
  }

  const bookings = await Booking.find({
    user: userId,
    status: 'CONFIRMED',
  })
    .sort({ journeyDate: 1, createdAt: -1 })
    .populate('train', 'trainNumber name type classes')
    .lean();

  return bookings.map((b) => ({
    ...b,
    possibleHigherClasses: getHigherClasses(b.coachClass).filter((cls) =>
      b.train?.classes?.includes(cls)
    ),
  }));
}

export async function respondToUpgradeOffer({ userId, bookingId, action }) {
  if (!['ACCEPT', 'DECLINE'].includes(action)) {
    throw new AppError('Action must be ACCEPT or DECLINE.', 400, 'INVALID_ACTION');
  }

  if (action === 'DECLINE') {
    const booking = await Booking.findOne({ _id: bookingId, user: userId });
    if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    booking.upgradePreference.status = 'DECLINED';
    booking.upgradePreference.pendingOffer = {};
    await booking.save();
    return { booking, promoted: [] };
  }

  let promotedWaitlist = [];
  let trainIdForSocket = null;
  let journeyDateForSocket = null;

  const updatedBooking = await runInTransaction(async (session) => {
    const booking = await Booking.findOne({ _id: bookingId, user: userId }).session(session);
    if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');

    const offer = booking.upgradePreference?.pendingOffer;
    if (booking.upgradePreference?.status !== 'OFFER_AVAILABLE' || !offer?.toClass) {
      throw new AppError('No active upgrade offer available for this booking.', 400, 'NO_UPGRADE_OFFER');
    }

    const oldClass = booking.coachClass;
    const oldSeats = booking.passengers.map((p) => p.assignedSeatLabel).filter(Boolean);
    trainIdForSocket = booking.train;
    journeyDateForSocket = booking.journeyDate;

    // Verify offered seats are still available or pick fresh ones in target class
    const availSeats = await findAvailableSeatsForSegment({
      trainId: booking.train,
      journeyDate: booking.journeyDate,
      coachClass: offer.toClass,
      fromIndex: booking.fromIndex,
      toIndex: booking.toIndex,
      session,
    });

    const offeredIds = new Set((offer.newSeatIds || []).map(String));
    let chosenSeats = availSeats.filter((s) => offeredIds.has(String(s._id)));
    if (chosenSeats.length < booking.passengers.length) {
      chosenSeats = selectBestAvailableSeats(availSeats, booking.passengers) || [];
    }

    if (chosenSeats.length < booking.passengers.length) {
      booking.upgradePreference.status = 'MONITORING';
      booking.upgradePreference.pendingOffer = {};
      await booking.save({ session });
      throw new AppError(
        'Offered higher-class seats were just booked by another passenger. Monitoring resumed.',
        409,
        'UPGRADE_SEATS_TAKEN'
      );
    }

    // 1. Release old allocations
    await releaseAllocationsForBooking({
      bookingId: booking._id,
      newStatus: 'UPGRADED',
      notes: `Upgraded from ${oldClass} to ${offer.toClass}`,
      session,
    });

    // 2. Allocate new higher-class seats atomically
    booking.coachClass = offer.toClass;
    await allocateSeatsAtomically({
      booking,
      seatsToAllocate: chosenSeats,
      allocationSource: 'UPGRADE',
      session,
    });

    // 3. Update booking passengers & metadata
    booking.passengers = booking.passengers.map((p, idx) => {
      const seat = chosenSeats[idx];
      const pObj = p.toObject ? p.toObject() : { ...p };
      return {
        ...pObj,
        assignedSeat: seat._id,
        assignedCoachCode: seat.coachCode,
        assignedSeatNumber: seat.seatNumber,
        assignedSeatLabel: seat.seatLabel,
        assignedBerthType: seat.berthType,
        allocationStatus: 'CONFIRMED',
      };
    });
    booking.totalFare += offer.additionalFare || 0;
    booking.upgradePreference.status = 'UPGRADED';
    booking.upgradePreference.upgradeHistory.push({
      upgradedAt: new Date(),
      fromClass: oldClass,
      toClass: offer.toClass,
      oldSeats,
      newSeats: chosenSeats.map((s) => s.seatLabel),
      additionalFare: offer.additionalFare || 0,
    });
    booking.upgradePreference.pendingOffer = {};

    const qrPayload = JSON.stringify({
      pnr: booking.pnr,
      train: String(booking.train),
      from: booking.fromStationCode,
      to: booking.toStationCode,
      date: booking.journeyDate,
      class: booking.coachClass,
      seats: chosenSeats.map((s) => s.seatLabel),
      status: 'CONFIRMED',
    });
    booking.qrCodeData = await QRCode.toDataURL(qrPayload);

    await booking.save({ session });

    // 4. Promote waiting-list passengers in the vacated lower class!
    promotedWaitlist = await processEligibleWaitingQueue({
      trainId: booking.train,
      journeyDate: booking.journeyDate,
      coachClass: oldClass,
      session,
    });

    return booking;
  });

  await createAndEmitNotification({
    userId,
    title: 'Seat Upgrade Confirmed!',
    message: `PNR ${updatedBooking.pnr} upgraded to ${updatedBooking.coachClass} (${updatedBooking.passengers.map((p) => p.assignedSeatLabel).join(', ')}).`,
    type: 'BOOKING',
    relatedBooking: updatedBooking._id,
    pnr: updatedBooking.pnr,
    actionUrl: `/bookings/${updatedBooking._id}`,
  });

  if (promotedWaitlist.length > 0) {
    await notifyPromotedPassengers(promotedWaitlist, trainIdForSocket, journeyDateForSocket);
  }
  if (trainIdForSocket) {
    emitTrainAvailabilityUpdate(trainIdForSocket, journeyDateForSocket, { reason: 'seat_upgraded' });
  }

  return { booking: updatedBooking, promoted: promotedWaitlist };
}
