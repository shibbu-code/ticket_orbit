import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { runInTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { releaseAllocationsForBooking } from './seatAllocation.service.js';
import {
  notifyPromotedPassengers,
  processEligibleWaitingQueue,
} from './waitingQueue.service.js';
import { scanAndGenerateUpgradeOffers } from './upgrade.service.js';
import { createAndEmitNotification } from './notification.service.js';
import { emitTrainAvailabilityUpdate } from '../config/socket.js';

export async function cancelBooking({ userId, bookingId, reason = 'Cancelled by passenger' }) {
  let promotedWaitlist = [];
  let trainIdForSocket = null;
  let journeyDateForSocket = null;
  let refundAmount = 0;

  const cancelledBooking = await runInTransaction(async (session) => {
    const booking = await Booking.findOne({ _id: bookingId, user: userId }).session(session);
    if (!booking) {
      throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    }
    if (booking.status === 'CANCELLED') {
      throw new AppError('This booking is already cancelled.', 400, 'ALREADY_CANCELLED');
    }
    if (!['CONFIRMED', 'WAITING', 'PENDING_PAYMENT'].includes(booking.status)) {
      throw new AppError(
        `Cannot cancel booking in ${booking.status} status.`,
        400,
        'CANNOT_CANCEL'
      );
    }

    const previousStatus = booking.status;
    trainIdForSocket = booking.train;
    journeyDateForSocket = booking.journeyDate;

    // Calculate simulated refund: 100% for WAITING, 90% for CONFIRMED
    if (previousStatus === 'WAITING') {
      refundAmount = booking.totalFare;
    } else if (previousStatus === 'CONFIRMED') {
      refundAmount = Math.round(booking.totalFare * 0.9);
    }

    // 1. Release seat allocations if any
    if (previousStatus === 'CONFIRMED') {
      await releaseAllocationsForBooking({
        bookingId: booking._id,
        newStatus: 'RELEASED',
        notes: reason,
        session,
      });
    }

    // 2. Cancel waiting queue entry if waiting
    if (previousStatus === 'WAITING') {
      await WaitingQueue.updateOne(
        { booking: booking._id, status: 'WAITING' },
        { $set: { status: 'CANCELLED', notes: reason } },
        { session }
      );
    }

    // 3. Update Payment status to REFUNDED if paid
    if (refundAmount > 0) {
      await Payment.updateMany(
        { booking: booking._id, status: 'SUCCESS' },
        {
          $set: {
            status: 'REFUNDED',
            refundRef: `REF-${Date.now()}`,
            refundedAt: new Date(),
          },
        },
        { session }
      );
    }

    // 4. Update booking status & append cancellation history
    booking.status = 'CANCELLED';
    booking.passengers = booking.passengers.map((p) => {
      const pObj = p.toObject ? p.toObject() : { ...p };
      return { ...pObj, allocationStatus: 'CANCELLED' };
    });
    booking.cancellationHistory.push({
      cancelledAt: new Date(),
      reason,
      refundAmount,
      previousStatus,
    });
    if (booking.upgradePreference?.status === 'OFFER_AVAILABLE') {
      booking.upgradePreference.status = 'NONE';
      booking.upgradePreference.pendingOffer = {};
    }
    await booking.save({ session });

    // 5. Reallocate freed segments to eligible waiting-list bookings!
    if (previousStatus === 'CONFIRMED') {
      promotedWaitlist = await processEligibleWaitingQueue({
        trainId: booking.train,
        journeyDate: booking.journeyDate,
        coachClass: booking.coachClass,
        session,
      });
    }

    return booking;
  });

  await createAndEmitNotification({
    userId,
    title: `Booking Cancelled (${cancelledBooking.pnr})`,
    message:
      refundAmount > 0
        ? `Your ticket PNR ${cancelledBooking.pnr} is cancelled. Refund of ₹${refundAmount} initiated.`
        : `Your draft booking PNR ${cancelledBooking.pnr} has been cancelled.`,
    type: 'CANCELLATION',
    relatedBooking: cancelledBooking._id,
    pnr: cancelledBooking.pnr,
    actionUrl: `/bookings/${cancelledBooking._id}`,
  });

  if (promotedWaitlist.length > 0) {
    await notifyPromotedPassengers(promotedWaitlist, trainIdForSocket, journeyDateForSocket);
  }

  if (trainIdForSocket) {
    emitTrainAvailabilityUpdate(trainIdForSocket, journeyDateForSocket, {
      reason: 'booking_cancelled',
    });
    await scanAndGenerateUpgradeOffers({
      trainId: trainIdForSocket,
      journeyDate: journeyDateForSocket,
    });
  }

  const populated = await Booking.findById(cancelledBooking._id)
    .populate('train', 'trainNumber name type')
    .lean();

  return {
    booking: populated,
    refundAmount,
    promotedWaitlist,
  };
}
