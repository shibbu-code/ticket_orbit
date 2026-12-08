import QRCode from 'qrcode';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { Booking } from '../models/Booking.js';
import {
  allocateSeatsAtomically,
  findAvailableSeatsForSegment,
} from './seatAllocation.service.js';
import { createAndEmitNotification } from './notification.service.js';
import { emitToUser, emitTrainAvailabilityUpdate } from '../config/socket.js';

/**
 * Adds a booking to the intelligent waiting queue with an atomic queue position.
 */
export async function enqueueBooking({ booking, session = null }) {
  const lastEntry = await WaitingQueue.findOne({
    train: booking.train,
    journeyDate: booking.journeyDate,
    coachClass: booking.coachClass,
  })
    .sort({ queueNumber: -1 })
    .session(session)
    .lean();

  const nextQueueNumber = (lastEntry?.queueNumber || 0) + 1;

  const [entry] = await WaitingQueue.create(
    [
      {
        booking: booking._id,
        user: booking.user,
        train: booking.train,
        journeyDate: booking.journeyDate,
        coachClass: booking.coachClass,
        fromIndex: booking.fromIndex,
        toIndex: booking.toIndex,
        fromStationCode: booking.fromStationCode,
        toStationCode: booking.toStationCode,
        passengersCount: booking.passengers.length,
        queueNumber: nextQueueNumber,
        status: 'WAITING',
        eligibleForPromotion: false,
      },
    ],
    { session }
  );

  return entry;
}

/**
 * Picks optimal available seats matching passenger berth preferences where possible.
 */
export function selectBestAvailableSeats(availableSeats, passengers) {
  const remaining = [...availableSeats];
  const chosen = [];

  for (const passenger of passengers) {
    let pickIdx = -1;
    if (passenger.berthPreference && passenger.berthPreference !== 'ANY') {
      pickIdx = remaining.findIndex((s) => s.berthType === passenger.berthPreference);
    }
    if (pickIdx === -1) {
      pickIdx = 0;
    }
    if (pickIdx >= remaining.length) return null;
    chosen.push(remaining.splice(pickIdx, 1)[0]);
  }
  return chosen;
}

/**
 * Scans WAITING entries for a train/date/class in FIFO queueNumber order and
 * promotes every entry whose journey segment now has sufficient vacant seats.
 */
export async function processEligibleWaitingQueue({
  trainId,
  journeyDate,
  coachClass,
  session = null,
}) {
  const waitingEntries = await WaitingQueue.find({
    train: trainId,
    journeyDate,
    coachClass,
    status: 'WAITING',
  })
    .sort({ queueNumber: 1 })
    .session(session);

  const promotedResults = [];

  for (const entry of waitingEntries) {
    const availableSeats = await findAvailableSeatsForSegment({
      trainId,
      journeyDate,
      coachClass,
      fromIndex: entry.fromIndex,
      toIndex: entry.toIndex,
      session,
    });

    if (availableSeats.length < entry.passengersCount) {
      continue;
    }

    const booking = await Booking.findById(entry.booking).session(session);
    if (!booking || booking.status !== 'WAITING') {
      continue;
    }

    const chosenSeats = selectBestAvailableSeats(availableSeats, booking.passengers);
    if (!chosenSeats || chosenSeats.length < booking.passengers.length) {
      continue;
    }

    await allocateSeatsAtomically({
      booking,
      seatsToAllocate: chosenSeats,
      allocationSource: 'WAITLIST_PROMOTION',
      session,
    });

    booking.status = 'CONFIRMED';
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

    const qrPayload = JSON.stringify({
      pnr: booking.pnr,
      train: String(booking.train),
      from: booking.fromStationCode,
      to: booking.toStationCode,
      date: booking.journeyDate,
      seats: chosenSeats.map((s) => s.seatLabel),
      status: 'CONFIRMED',
    });
    booking.qrCodeData = await QRCode.toDataURL(qrPayload);
    await booking.save({ session });

    entry.status = 'PROMOTED';
    entry.eligibleForPromotion = true;
    entry.promotedAt = new Date();
    entry.promotedSeats = chosenSeats.map((s) => s.seatLabel);
    entry.notes = `Auto-promoted to ${entry.promotedSeats.join(', ')}`;
    await entry.save({ session });

    promotedResults.push({
      waitingId: entry._id,
      bookingId: booking._id,
      pnr: booking.pnr,
      userId: booking.user,
      seats: entry.promotedSeats,
    });
  }

  return promotedResults;
}

/**
 * Post-commit notifications for promoted waiting-list passengers.
 */
export async function notifyPromotedPassengers(promotedResults, trainId, journeyDate) {
  for (const item of promotedResults) {
    await createAndEmitNotification({
      userId: item.userId,
      title: 'Waiting List Confirmed!',
      message: `Great news! Your ticket PNR ${item.pnr} has been promoted from Waiting List to CONFIRMED (${item.seats.join(', ')}).`,
      type: 'WAITLIST_PROMOTED',
      relatedBooking: item.bookingId,
      pnr: item.pnr,
      actionUrl: `/bookings/${item.bookingId}`,
    });
    emitToUser(item.userId, 'waitlist:promoted', item);
  }
  if (promotedResults.length > 0 && trainId && journeyDate) {
    emitTrainAvailabilityUpdate(trainId, journeyDate, { reason: 'waitlist_promoted' });
  }
}

export async function getUserWaitingQueue(userId) {
  const entries = await WaitingQueue.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate('train', 'trainNumber name type')
    .populate('booking', 'pnr totalFare status passengers departureTime arrivalTime')
    .lean();

  // Enrich active entries with live ahead-in-queue count & current segment eligibility
  const enriched = [];
  for (const entry of entries) {
    let aheadCount = 0;
    let availableNow = 0;
    if (entry.status === 'WAITING') {
      aheadCount = await WaitingQueue.countDocuments({
        train: entry.train?._id || entry.train,
        journeyDate: entry.journeyDate,
        coachClass: entry.coachClass,
        status: 'WAITING',
        queueNumber: { $lt: entry.queueNumber },
      });
      const avail = await findAvailableSeatsForSegment({
        trainId: entry.train?._id || entry.train,
        journeyDate: entry.journeyDate,
        coachClass: entry.coachClass,
        fromIndex: entry.fromIndex,
        toIndex: entry.toIndex,
      });
      availableNow = avail.length;
    }

    enriched.push({
      ...entry,
      aheadCount,
      liveAvailableSeatsForSegment: availableNow,
      isCurrentlyEligible: entry.status === 'WAITING' && availableNow >= entry.passengersCount,
    });
  }

  return enriched;
}

export async function getTrainWaitingSummary({ trainId, journeyDate, coachClass }) {
  const filter = { train: trainId, journeyDate, status: 'WAITING' };
  if (coachClass) filter.coachClass = coachClass.toUpperCase();
  return WaitingQueue.find(filter)
    .sort({ queueNumber: 1 })
    .select('queueNumber coachClass fromStationCode toStationCode passengersCount createdAt')
    .lean();
}
